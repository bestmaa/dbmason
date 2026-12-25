"""Static, offline HTML. Only allowlisted labels and validated numbers reach the view."""
from html import escape

STYLE = """
*{box-sizing:border-box}
body{background:#f2f5f7;color:#18344a;font:16px/1.55 system-ui;margin:0}
main{max-width:56rem;margin:auto;padding:clamp(1rem,5vw,4rem)}
small{color:#006958;font-weight:700;letter-spacing:.09em;text-transform:uppercase}
h1{font-size:clamp(1.8rem,5vw,2.8rem);line-height:1.15;margin:.45rem 0}
p{max-width:65ch}
section{background:white;border:1px solid #ccd8df;border-radius:.75rem;margin:1.25rem 0;overflow:auto}
h2{font-size:1.1rem;margin:0;padding:1rem;color:#006958}
table{border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums}
th,td{border-top:1px solid #dae3e7;text-align:right;padding:.8rem 1rem}
th{background:#f7fafb;font-size:.85rem}
th:first-child,td:first-child{text-align:left}
footer{font-size:.95rem;color:#455e70}
@media(max-width:32rem){th,td{padding:.6rem .4rem;font-size:.82rem}}
"""


def render(engine, plans):
    if engine == 'postgresql':
        label, rows, cost = 'PostgreSQL 17', 'Rows emitted', 'Total cost'
        detail = 'Each node includes its input cost. Do not add costs down the tree.'
    else:
        label, rows, cost = 'MySQL 8.4', 'Rows examined per scan', 'Query cost'
        detail = 'ref uses an index lookup. ALL scans the table. Cost covers the query block.'
    sections = []
    for choice, nodes in plans.items():
        title = 'Indexed filter' if choice == 'indexed' else 'Unindexed filter'
        body = ''.join(
            f'<tr><td>{"↳ " if i else ""}{escape(name)}</td><td>{escape(count)}</td>'
            f'<td>{escape(value)}</td></tr>' for i, (name, count, value) in enumerate(nodes))
        sections.append(f"""<section><h2>{title}</h2><table aria-label="{title}">
<thead><tr><th>Operator</th><th>{rows}</th><th>{cost}</th></tr></thead>
<tbody>{body}</tbody></table></section>""")
    return f"""<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<title>Estimated plans · {label}</title><style>{STYLE}</style>
<main><small>DBMason · {label} · Local fixture</small>
<h1>Estimated read plans</h1>
<p>These are optimizer estimates. The reads were never executed. Actual row counts
and runtime are unavailable.</p>
{''.join(sections)}
<footer><p>{detail}</p>
<p>Costs use {label} planner units. They cannot predict milliseconds or be compared
across engines. Statistics and data distribution can change the estimates.</p>
</footer></main></html>"""
