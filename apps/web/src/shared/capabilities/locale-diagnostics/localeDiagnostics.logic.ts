export const messages = {
  'Direct right present': 'प्रत्यक्ष अधिकार मौजूद',
  'Direct right absent': 'प्रत्यक्ष अधिकार नहीं है',
  'Also available to PUBLIC': 'PUBLIC को भी उपलब्ध है',
  'Also granted at a wider scope': 'व्यापक दायरे में भी अनुदानित है',
  'Changes stopped. Preview again to review the remaining steps.':
    'बदलाव रुक गए। शेष चरणों की समीक्षा के लिए फिर पूर्वावलोकन करें।',
  'Confirm once within two minutes. Other direct rights stay unchanged.':
    'दो मिनट के भीतर एक बार पुष्टि करें। अन्य प्रत्यक्ष अधिकार यथावत रहेंगे।',
  'I confirm this role may create more schemas in this database.':
    'मैं पुष्टि करता हूँ कि यह भूमिका इस डेटाबेस में और स्कीमा बना सकती है।',
  'Apply reviewed changes': 'समीक्षित बदलाव लागू करें',
  'Change {engine} permissions': '{engine} अनुमतियाँ बदलें',
  'Account user': 'खाते का उपयोगकर्ता',
  'Target role': 'लक्षित भूमिका',
  'Account host': 'खाते का होस्ट',
  'The % account may match remote clients. Verify the host before applying.':
    '% वाला खाता दूरस्थ क्लाइंट से मेल खा सकता है। लागू करने से पहले होस्ट सत्यापित करें।',
  'Database CREATE lets this role create more schemas. Review this change on its own.':
    'डेटाबेस CREATE से यह भूमिका और स्कीमा बना सकती है। इस बदलाव की अलग समीक्षा करें।',
  'Add step': 'चरण जोड़ें',
  'Checking permissions…': 'अनुमतियाँ जाँच रहे हैं…',
  'Preview changes': 'बदलावों का पूर्वावलोकन',
  'Review up to 12 direct changes for one account and database. Database rights cover all its tables. Enter the exact host stored with the account.':
    'एक खाते और डेटाबेस के लिए 12 प्रत्यक्ष बदलाव तक की समीक्षा करें। डेटाबेस अधिकार उसकी सभी टेबल पर लागू होते हैं। खाते के साथ सहेजा सटीक होस्ट दर्ज करें।',
  'Review up to 12 direct changes for one role in one database. For future objects, enter the role that will create them. Other creators keep their defaults.':
    'एक डेटाबेस में एक भूमिका के लिए 12 प्रत्यक्ष बदलाव तक की समीक्षा करें। भावी ऑब्जेक्ट के लिए उन्हें बनाने वाली भूमिका दर्ज करें। अन्य रचनाकारों के डिफ़ॉल्ट यथावत रहेंगे।',
  'Steps run in order. If a step fails, earlier changes may remain. Check each result before retrying.':
    'चरण क्रम में चलते हैं। कोई चरण विफल होने पर पिछले बदलाव बने रह सकते हैं। दोबारा प्रयास से पहले हर परिणाम जाँचें।',
  'Review changes': 'बदलावों की समीक्षा',
  'Permissions verified': 'अनुमतियाँ सत्यापित',
  'Some steps remain outstanding': 'कुछ चरण बाकी हैं',
  'Check live permissions before retrying': 'दोबारा प्रयास से पहले लाइव अनुमतियाँ जाँचें',
  pending: 'लंबित',
  skipped: 'छोड़ा गया',
  applied: 'लागू',
  outstanding: 'बाकी',
  unknown: 'अज्ञात',
  unchanged: 'यथावत',
  remaining: 'शेष',
  'Check the exact user and host, a non-system database and the table for any column.':
    'सटीक उपयोगकर्ता और होस्ट, गैर-सिस्टम डेटाबेस तथा कॉलम की टेबल जाँचें।',
  'Check the exact names. Use a non-system database and schema and at most 63 bytes per name.':
    'सटीक नाम जाँचें। गैर-सिस्टम डेटाबेस और स्कीमा तथा हर नाम के लिए अधिकतम 63 बाइट इस्तेमाल करें।',
  'Preview expired. Request a new preview.': 'पूर्वावलोकन समाप्त हो गया। नया पूर्वावलोकन माँगें।',
  'The preview expired or its target changed. Start again.':
    'पूर्वावलोकन समाप्त हो गया या उसका लक्ष्य बदल गया। फिर शुरू करें।',
  'Review blocked. Check your role, the target account, table and grant authority.':
    'समीक्षा अवरुद्ध। अपनी भूमिका, लक्षित खाता, टेबल और अनुदान अधिकार जाँचें।',
  'Check the names and select a supported table privilege.':
    'नाम जाँचें और समर्थित टेबल अधिकार चुनें।',
  'This name is taken or the review is stale. Reload schemas and review again.':
    'यह नाम पहले से इस्तेमाल हो रहा है या समीक्षा पुरानी है। स्कीमा फिर लोड करके समीक्षा करें।',
  'Check database CREATE, permission to assume this owner and the owner’s default schema privileges.':
    'डेटाबेस CREATE, इस स्वामी की भूमिका ग्रहण करने की अनुमति और उसके डिफ़ॉल्ट स्कीमा अधिकार जाँचें।',
  'Use an application database, a non-reserved schema name and an explicit owner.':
    'एप्लिकेशन डेटाबेस, गैर-आरक्षित स्कीमा नाम और स्पष्ट स्वामी इस्तेमाल करें।',
  'Creation could not be verified. Reload schemas before retrying.':
    'निर्माण सत्यापित नहीं हो सका। पुनः प्रयास से पहले स्कीमा फिर लोड करें।',
  'Could not inspect this database. Check the connection and try again.':
    'इस डेटाबेस की जाँच नहीं हो सकी। कनेक्शन जाँचकर फिर प्रयास करें।',
  'Cannot load access profiles. Check your session and refresh.':
    'एक्सेस प्रोफ़ाइल लोड नहीं हो सकीं। अपना सत्र जाँचें और रीफ़्रेश करें।',
  'Profile or permissions changed, or review expired. Refresh profiles and preview again.':
    'प्रोफ़ाइल या अनुमतियाँ बदल गईं, या समीक्षा समाप्त हुई। प्रोफ़ाइल रीफ़्रेश कर फिर पूर्वावलोकन करें।',
  'Review expired or permissions changed. Preview again.':
    'समीक्षा समाप्त हुई या अनुमतियाँ बदल गईं। फिर पूर्वावलोकन करें।',
  'Cannot verify the account, grant authority or exact scope. Check wider grants and role links.':
    'खाता, अनुदान अधिकार या सटीक दायरा सत्यापित नहीं हो सका। व्यापक अनुदान और भूमिका लिंक जाँचें।',
  'Cannot verify this role, object, creator or grant authority.':
    'यह भूमिका, ऑब्जेक्ट, रचनाकार या अनुदान अधिकार सत्यापित नहीं हो सका।',
  'Check the account host, object names and conflicting steps.':
    'खाते का होस्ट, ऑब्जेक्ट नाम और परस्पर विरोधी चरण जाँचें।',
  'Check names, duplicate steps and privilege choices. Review database CREATE separately.':
    'नाम, दोहराए गए चरण और अधिकार विकल्प जाँचें। डेटाबेस CREATE की अलग समीक्षा करें।',
  'Outcome unknown. Check live rights before trying again.':
    'परिणाम अज्ञात है। फिर प्रयास से पहले लाइव अधिकार जाँचें।',
  'Could not load a preview. Check the server and try again.':
    'पूर्वावलोकन लोड नहीं हो सका। सर्वर जाँचकर फिर प्रयास करें.',
  'Create database': 'डेटाबेस बनाएँ',
  'Create login': 'लॉगिन बनाएँ',
  'Enable login': 'लॉगिन सक्षम करें',
  'Disable login': 'लॉगिन अक्षम करें',
  'Rotate password': 'पासवर्ड बदलें',
  'Remove login': 'लॉगिन हटाएँ',
  Operation: 'कार्रवाई',
  'Database name': 'डेटाबेस का नाम',
  'Role name': 'भूमिका का नाम',
  'User name': 'उपयोगकर्ता का नाम',
  'Owner role (optional)': 'स्वामी की भूमिका (वैकल्पिक)',
  'Grant CONNECT on databases (comma-separated, optional)':
    'डेटाबेस पर CONNECT अनुदान (कॉमा से अलग, वैकल्पिक)',
  'Preview operation': 'कार्रवाई का पूर्वावलोकन',
  'Change verified on the server.': 'सर्वर पर बदलाव सत्यापित हुआ।',
  'Save this password now. Leaving this screen clears it.':
    'यह पासवर्ड अभी सहेजें। इस स्क्रीन से बाहर निकलने पर यह हट जाएगा।',
  Done: 'हो गया',
  'Removal blocked by dependencies': 'निर्भरताओं के कारण हटाना अवरुद्ध',
  'Showing the first 100 dependencies.': 'पहली 100 निर्भरताएँ दिखाई जा रही हैं।',
  'Review another target': 'दूसरे लक्ष्य की समीक्षा करें',
  Target: 'लक्ष्य',
  'This account permits connections from any matching network address.':
    'यह खाता किसी भी मेल खाने वाले नेटवर्क पते से कनेक्शन की अनुमति देता है।',
  'Grant CONNECT on {databases}': '{databases} पर CONNECT अनुदान दें',
  'No additional grants. Existing server defaults may allow access.':
    'कोई अतिरिक्त अनुदान नहीं। मौजूदा सर्वर डिफ़ॉल्ट एक्सेस की अनुमति दे सकते हैं।',
  'Removing this login cannot be undone. Check the target before confirming.':
    'यह लॉगिन हटाने के बाद वापस नहीं लाया जा सकता। पुष्टि से पहले लक्ष्य जाँचें।',
  'Confirm operation': 'कार्रवाई की पुष्टि करें',
  Cancel: 'रद्द करें',
  'Databases and logins': 'डेटाबेस और लॉगिन',
  'Back to connection': 'कनेक्शन पर वापस जाएँ',
  '{engine} · {username} at {address} / {database}':
    '{engine} · {address} पर {username} / {database}',
  'Check the engine, name, owner, host and database list.':
    'इंजन, नाम, स्वामी, होस्ट और डेटाबेस सूची जाँचें।',
  'The account or database is protected, or your role does not allow this operation.':
    'खाता या डेटाबेस सुरक्षित है, या आपकी भूमिका इस कार्रवाई की अनुमति नहीं देती।',
  'Target missing, already present or changed. Check the exact identity and preview again.':
    'लक्ष्य गायब है, पहले से मौजूद है या बदल गया है। सटीक पहचान जाँचकर फिर पूर्वावलोकन करें।',
  'Could not verify the outcome. Inspect live accounts and databases before retrying.':
    'परिणाम सत्यापित नहीं हो सका। दोबारा प्रयास से पहले लाइव खाते और डेटाबेस जाँचें।',
  'Connection report': 'कनेक्शन रिपोर्ट',
  'Copy redacted report': 'संवेदनशील जानकारी रहित रिपोर्ट कॉपी करें',
  'Connection doctor': 'कनेक्शन जाँच',
  'Check as': 'इस रूप में जाँचें',
  'Saved management login': 'सहेजा गया प्रबंधन लॉगिन',
  'Application login': 'एप्लिकेशन लॉगिन',
  'Database to check': 'जाँच का डेटाबेस',
  'Application user': 'एप्लिकेशन उपयोगकर्ता',
  'Application password': 'एप्लिकेशन पासवर्ड',
  'Schema to check': 'जाँच का स्कीमा',
  'Sequence to check (optional)': 'जाँच का सीक्वेंस (वैकल्पिक)',
  'Expected account host': 'अपेक्षित खाते का होस्ट',
  'Exact MySQL account host': 'MySQL खाते का सटीक होस्ट',
  'The password is used for this check only and cleared when submitted.':
    'पासवर्ड केवल इस जाँच के लिए इस्तेमाल होता है और सबमिट होने पर साफ़ कर दिया जाता है।',
  'Switch to the application login to check its own permissions.':
    'एप्लिकेशन की अपनी अनुमतियाँ जाँचने के लिए उसके लॉगिन पर स्विच करें।',
  'This connection does not verify the certificate and hostname. Review the TLS settings before sending credentials.':
    'यह कनेक्शन सर्टिफ़िकेट और होस्टनाम सत्यापित नहीं करता। लॉगिन जानकारी भेजने से पहले TLS सेटिंग जाँचें।',
  'Run checks': 'जाँच चलाएँ',
  'Host policy': 'होस्ट नीति',
  'Server reachable': 'सर्वर तक पहुँच',
  'Certificate and hostname': 'सर्टिफ़िकेट और होस्टनाम',
  Authentication: 'प्रमाणीकरण',
  'Database access': 'डेटाबेस एक्सेस',
  'Session identity': 'सत्र की पहचान',
  'Permission metadata': 'अनुमति मेटाडेटा',
  'Schema exists': 'स्कीमा मौजूद है',
  'Schema usage': 'स्कीमा का उपयोग',
  'Create a schema': 'स्कीमा बनाएँ',
  'Create tables': 'टेबल बनाएँ',
  'Use sequence': 'सीक्वेंस इस्तेमाल करें',
  'Writable server': 'लिखने योग्य सर्वर',
  'Alter tables': 'टेबल बदलें',
  'Insert data': 'डेटा डालें',
  'Create indexes': 'इंडेक्स बनाएँ',
  'Migration prerequisites': 'माइग्रेशन की पूर्वशर्तें',
  'Ask the operator to check the saved destination against the database host allowlist.':
    'ऑपरेटर से सहेजे गंतव्य को डेटाबेस होस्ट की अनुमति सूची में जाँचने को कहें।',
  'Check name resolution, the database listener and the network route.':
    'नाम रिज़ॉल्यूशन, डेटाबेस लिसनर और नेटवर्क रूट जाँचें।',
  'Verify the trusted CA and match the saved hostname to the certificate.':
    'विश्वसनीय CA सत्यापित करें और सहेजे होस्टनाम को सर्टिफ़िकेट से मिलाएँ।',
  'Check the login, password and server authentication policy.':
    'लॉगिन, पासवर्ड और सर्वर प्रमाणीकरण नीति जाँचें।',
  'Review access to the selected database separately from the password.':
    'चुने डेटाबेस के एक्सेस की पासवर्ड से अलग समीक्षा करें।',
  'Check the effective login. On MySQL, match the exact account host selected by the server.':
    'प्रभावी लॉगिन जाँचें। MySQL में सर्वर द्वारा चुने सटीक खाते के होस्ट से मिलान करें।',
  'Inspect catalog visibility with a database administrator. No missing grant can be inferred.':
    'डेटाबेस प्रशासक के साथ कैटलॉग की दृश्यता जाँचें। किसी गायब अनुदान का अनुमान नहीं लगाया जा सकता।',
  'Check whether this server or login defaults to read-only transactions.':
    'जाँचें कि यह सर्वर या लॉगिन डिफ़ॉल्ट रूप से केवल पढ़ने वाले ट्रांज़ैक्शन इस्तेमाल करता है या नहीं।',
  'Have an authorized administrator provision this schema once with its intended owner.':
    'अधिकृत प्रशासक से इस स्कीमा को उसके निर्धारित स्वामी के साथ एक बार बनवाएँ।',
  'Review USAGE on this schema for the selected role.':
    'चुनी भूमिका के लिए इस स्कीमा पर USAGE की समीक्षा करें।',
  'Provision the schema once in Permissions, then run schema DDL in a separate deployment migration. Disable startup schema creation for the runtime login.':
    'अनुमतियाँ अनुभाग में स्कीमा एक बार बनाएँ, फिर अलग डिप्लॉयमेंट माइग्रेशन में स्कीमा DDL चलाएँ। रनटाइम लॉगिन के लिए स्टार्टअप स्कीमा निर्माण बंद करें।',
  'Review table creation for the migration login in this scope.':
    'इस दायरे में माइग्रेशन लॉगिन के लिए टेबल बनाने की अनुमति की समीक्षा करें।',
  'Check the sequence name and USAGE in this schema. No value was consumed.':
    'इस स्कीमा में सीक्वेंस का नाम और USAGE जाँचें। कोई वैल्यू इस्तेमाल नहीं हुई।',
  'Review ALTER for the migration account.': 'माइग्रेशन खाते के लिए ALTER की समीक्षा करें।',
  'Review INSERT for the migration account before altering tables.':
    'टेबल बदलने से पहले माइग्रेशन खाते के INSERT की समीक्षा करें।',
  'Review INDEX for migrations that create indexes.':
    'इंडेक्स बनाने वाले माइग्रेशन के लिए INDEX की समीक्षा करें।',
  'Review the failed prerequisites before running migrations.':
    'माइग्रेशन चलाने से पहले विफल पूर्वशर्तों की समीक्षा करें।',
  'The database was not found. Check the selected database name.':
    'डेटाबेस नहीं मिला। चुने डेटाबेस का नाम जाँचें।',
  'The server denied database access. Review CONNECT for this role.':
    'सर्वर ने डेटाबेस एक्सेस अस्वीकार किया। इस भूमिका के CONNECT की समीक्षा करें।',
  'The server denied database access. Check the database name and grants for the exact account host.':
    'सर्वर ने डेटाबेस एक्सेस अस्वीकार किया। डेटाबेस नाम और खाते के सटीक होस्ट के अनुदान जाँचें।',
  'The saved TLS mode does not verify the server identity. Use verify-full.':
    'सहेजा TLS मोड सर्वर की पहचान सत्यापित नहीं करता। verify-full इस्तेमाल करें।',
  'The server refused this client host. Check the MySQL account host rules.':
    'सर्वर ने इस क्लाइंट होस्ट को अस्वीकार किया। MySQL खाते के होस्ट नियम जाँचें।',
}
