"""Fixed projections for the two local review projects. No database client."""
import json
import re

VERSION = '2025-06-18'
MIME = 'application/json'
# Public aliases are independent of database identifiers and descriptions.
APPROVED = {
    'orchard': ('harvest', 'postgresql', 'table', ['date', 'integer']),
    'harbor': ('shipments', 'mysql', 'view', ['integer', 'text']),
}
METHODS = ('initialize', 'notifications/initialized', 'ping', 'resources/list',
           'resources/templates/list', 'resources/read')


def project_resource(project):
    alias, engine, kind, fields = APPROVED[project]
    descriptor = dict(uri=f'dbmason://{project}/catalog/{alias}', name=alias, mimeType=MIME)
    metadata = dict(project=project, alias=alias, engine=engine, kind=kind, fieldTypes=fields)
    return descriptor, metadata


def error(identifier, code=-32602):
    return dict(jsonrpc='2.0', id=identifier, error=dict(code=code, message='Request unavailable'))


def identifier(value):
    if type(value) is int and abs(value) < 2**53:
        return value
    if isinstance(value, str) and re.fullmatch('[a-zA-Z0-9_-]{1,64}', value):
        return value
    return None


class Session:
    def __init__(self):
        self.phase = 'new'

    def dispatch(self, message, project):
        if not isinstance(message, dict) or message.get('jsonrpc') != '2.0':
            return error(None, -32600)
        method = message.get('method')
        params = message.get('params', {})
        ident = identifier(message.get('id'))
        if not isinstance(method, str) or set(message) - {'jsonrpc', 'id', 'method', 'params'}:
            return error(ident, -32600)
        if 'id' not in message:
            if method == 'notifications/initialized' and self.phase == 'negotiated' and params == {}:
                self.phase = 'ready'
            return None
        if ident is None or not isinstance(params, dict):
            return error(ident)
        if method == 'initialize' and self.phase == 'new':
            info = params.get('clientInfo')
            if (set(params) != {'protocolVersion', 'capabilities', 'clientInfo'}
                    or not isinstance(params.get('protocolVersion'), str)
                    or not isinstance(params.get('capabilities'), dict)
                    or not isinstance(info, dict)
                    or not all(isinstance(info.get(field), str) for field in ('name', 'version'))):
                return error(ident)
            result = dict(protocolVersion=VERSION, capabilities={'resources': {}},
                          serverInfo=dict(name='local-catalog', version='1.0.0'))
            self.phase = 'negotiated'
        elif method == 'ping' and params == {}:
            result = {}
        elif self.phase != 'ready':
            return error(ident, -32600)
        elif method == 'resources/templates/list' and params == {}:
            result = {'resourceTemplates': []}
        elif method == 'resources/list' and params == {}:
            result = {'resources': [project_resource(project)[0]]}
        elif method == 'resources/read':
            descriptor, metadata = project_resource(project)
            if params != {'uri': descriptor['uri']}:
                return error(ident, -32002)
            result = {'contents': [dict(uri=descriptor['uri'], mimeType=MIME,
                                        text=json.dumps(metadata, separators=(',', ':')))]}
        else:
            return error(ident, -32601)
        return dict(jsonrpc='2.0', id=ident, result=result)
