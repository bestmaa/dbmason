export const messages = {
  'No sequence was requested.': 'किसी सीक्वेंस का अनुरोध नहीं किया गया।',
  'Check timed out. Retry after checking server load.':
    'जाँच का समय समाप्त हुआ। सर्वर लोड जाँचकर फिर प्रयास करें।',
  'The server did not provide enough evidence.': 'सर्वर से पर्याप्त प्रमाण नहीं मिले।',
  'Migration prerequisites (existing schema)': 'माइग्रेशन की पूर्वशर्तें (मौजूदा स्कीमा)',
  'Table creation and schema creation need different permissions':
    'टेबल और स्कीमा बनाने के लिए अलग अनुमतियाँ चाहिए',
  'Review {step}': '{step} की समीक्षा करें',
  'Completed checks passed': 'पूरी हुई जाँच सफल रही',
  'Check application-specific migrations separately.': 'एप्लिकेशन-विशिष्ट माइग्रेशन अलग से जाँचें।',
  'Checks an existing schema for USAGE and CREATE. Object ownership, new schemas and optional sequences are separate.':
    'मौजूदा स्कीमा पर USAGE और CREATE की जाँच। ऑब्जेक्ट स्वामित्व, नए स्कीमा और वैकल्पिक सीक्वेंस अलग हैं।',
  'Checks database-wide CREATE, ALTER, INSERT and INDEX. Object-specific rights may differ.':
    'पूरे डेटाबेस पर CREATE, ALTER, INSERT और INDEX की जाँच। ऑब्जेक्ट-विशिष्ट अधिकार अलग हो सकते हैं।',
  'Check a login against the saved server. These checks read permissions without changing data or granting access.':
    'सहेजे सर्वर पर लॉगिन जाँचें। ये जाँचें डेटा बदले या एक्सेस दिए बिना अनुमतियाँ पढ़ती हैं।',
  'Checking the connection…': 'कनेक्शन जाँच रहे हैं…',
  'Connection changed. Refresh and try again.': 'कनेक्शन बदल गया। रीफ़्रेश करके फिर प्रयास करें।',
  'Could not run checks. Review the fields, session and server availability.':
    'जाँच नहीं चल सकी। फ़ील्ड, सत्र और सर्वर उपलब्धता की समीक्षा करें।',
  'Redacted report copied.': 'संवेदनशील जानकारी रहित रिपोर्ट कॉपी हुई।',
  'Copy unavailable. Check clipboard access.': 'कॉपी उपलब्ध नहीं। क्लिपबोर्ड एक्सेस जाँचें।',
  passed: 'सफल',
  failed: 'विफल',
  'Review only. No grants have been changed.': 'केवल समीक्षा। कोई अनुदान नहीं बदला गया है।',
  'The account host can match remote clients.': 'खाते का होस्ट दूरस्थ क्लाइंट से मेल खा सकता है।',
  'A broader grant also supplies this right. Removing a table grant cannot remove that access.':
    'व्यापक अनुदान भी यह अधिकार देता है। टेबल अनुदान हटाने से वह एक्सेस नहीं हटेगा।',
  'Sequence privileges for generated values must be checked separately.':
    'जनरेट की गई वैल्यू के लिए सीक्वेंस अधिकार अलग से जाँचें।',
  'Direct privileges already match the request.':
    'प्रत्यक्ष अधिकार पहले से अनुरोध से मेल खाते हैं।',
  'Remove only the selected direct table grant.': 'केवल चुना हुआ प्रत्यक्ष टेबल अनुदान हटाएँ।',
  'Add only the missing direct table grant.': 'केवल गायब प्रत्यक्ष टेबल अनुदान जोड़ें।',
  'Extra table grants differ from Read and do not form a standard set.':
    'अतिरिक्त टेबल अनुदान Read से अलग हैं और मानक सेट नहीं बनाते।',
  'Direct grants differ from the standard sets for the selected objects.':
    'चुने गए ऑब्जेक्ट के प्रत्यक्ष अनुदान मानक सेट से अलग हैं।',
  'Role membership adds immediate rights to this direct match.':
    'भूमिका सदस्यता इस प्रत्यक्ष मिलान में तुरंत अधिकार जोड़ती है।',
  'Direct match. Other privileges require SET ROLE and are unavailable now.':
    'प्रत्यक्ष मिलान। अन्य अधिकारों के लिए SET ROLE ज़रूरी है और अभी उपलब्ध नहीं हैं।',
  'Direct match on the selected objects. Check actions for PUBLIC rights.':
    'चुने ऑब्जेक्ट पर प्रत्यक्ष मिलान। PUBLIC अधिकारों के लिए कार्रवाइयाँ जाँचें।',
  'Missing target, incomplete metadata or ambiguous database grant.':
    'लक्ष्य गायब है, मेटाडेटा अधूरा है या डेटाबेस अनुदान अस्पष्ट है।',
  'A separate table grant falls outside the database preset.':
    'अलग टेबल अनुदान डेटाबेस प्रीसेट के बाहर है।',
  'A column or routine grant adds access outside the database preset.':
    'कॉलम या रूटीन अनुदान डेटाबेस प्रीसेट के बाहर एक्सेस जोड़ता है।',
  'Global rights or grant options extend beyond this database preset.':
    'वैश्विक अधिकार या अनुदान विकल्प इस डेटाबेस प्रीसेट से आगे हैं।',
  'Role activation, proxy or dynamic privileges require review.':
    'भूमिका सक्रियता, प्रॉक्सी या डायनेमिक अधिकारों की समीक्षा आवश्यक है।',
  'Inspection budget exceeded. Try fewer logins or a narrower scope.':
    'जाँच सीमा पार हो गई। कम लॉगिन या संकुचित दायरे के साथ प्रयास करें।',
  'Direct database SELECT and SHOW VIEW match Read.':
    'प्रत्यक्ष डेटाबेस SELECT और SHOW VIEW, Read से मेल खाते हैं।',
  'No direct database privileges. Authentication still depends on account settings.':
    'कोई प्रत्यक्ष डेटाबेस अधिकार नहीं। प्रमाणीकरण अभी भी खाते की सेटिंग पर निर्भर है।',
  'Direct database read and data changes match Write.':
    'प्रत्यक्ष डेटाबेस पढ़ना और डेटा बदलना Write से मेल खाते हैं।',
  'Direct privileges cover the full database without grant option.':
    'प्रत्यक्ष अधिकार अनुदान विकल्प के बिना पूरे डेटाबेस पर लागू हैं।',
  'Direct database privileges differ from the standard sets.':
    'प्रत्यक्ष डेटाबेस अधिकार मानक सेट से अलग हैं।',
  'One or more named objects or the login could not be inspected.':
    'एक या अधिक निर्दिष्ट ऑब्जेक्ट या लॉगिन की जाँच नहीं हो सकी।',
  'Ownership or superuser access is outside a direct grant preset.':
    'स्वामित्व या सुपरयूज़र एक्सेस प्रत्यक्ष अनुदान प्रीसेट के बाहर है।',
  'A direct grant allows delegation.': 'प्रत्यक्ष अनुदान अधिकार सौंपने देता है।',
  'Object not visible or unsupported': 'ऑब्जेक्ट दृश्यमान नहीं या असमर्थित',
  'Engine privilege check': 'इंजन अधिकार जाँच',
  'Inspection budget exceeded': 'जाँच सीमा पार हुई',
  'Role or database unavailable': 'भूमिका या डेटाबेस उपलब्ध नहीं',
  'Account, database or grant metadata unavailable': 'खाता, डेटाबेस या अनुदान मेटाडेटा उपलब्ध नहीं',
  'Account unlocked and password current': 'खाता अनलॉक है और पासवर्ड वर्तमान है',
  'Exact user and host': 'सटीक उपयोगकर्ता और होस्ट',
  'Table could not be verified': 'टेबल सत्यापित नहीं हो सकी',
  'Pattern or partial revoke needs review': 'पैटर्न या आंशिक वापसी की समीक्षा ज़रूरी',
  'Incomplete grants': 'अधूरे अनुदान',
  'Role activation, proxy or dynamic grants need review':
    'भूमिका सक्रियता, प्रॉक्सी या डायनेमिक अनुदान की समीक्षा ज़रूरी',
  'No matching scope grant': 'मेल खाने वाला दायरा अनुदान नहीं',
  'Live catalog': 'लाइव कैटलॉग',
  Direct: 'प्रत्यक्ष',
  Inherited: 'विरासत में मिला',
  'Direct grant option': 'प्रत्यक्ष अनुदान विकल्प',
  'Owner ACL': 'स्वामी ACL',
  Superuser: 'सुपरयूज़र',
  'sequence USAGE or UPDATE': 'सीक्वेंस USAGE या UPDATE',
  '{scope} {right}': '{scope} {right}',
  '{kind} · {name}': '{kind} · {name}',
  '{kind} · {name}.*': '{kind} · {name}.*',
  '{kind} · {type} {name}': '{kind} · {type} {name}',
  'USAGE available': 'USAGE उपलब्ध',
  'UPDATE available': 'UPDATE उपलब्ध',
  'Neither privilege available': 'कोई भी अधिकार उपलब्ध नहीं',
  'Sequence not visible or unsupported': 'सीक्वेंस दृश्यमान नहीं या असमर्थित',
  '{reason}. USAGE from {usage}. UPDATE from {update}':
    '{reason}। USAGE का स्रोत {usage}। UPDATE का स्रोत {update}',
  Runtime: 'रनटाइम',
  Migration: 'माइग्रेशन',
  'Schema maintainer': 'स्कीमा मेंटेनर',
  runtime: 'रनटाइम',
  migration: 'माइग्रेशन',
  maintainer: 'मेंटेनर',
  connect: 'कनेक्ट',
  reader: 'रीडर',
  writer: 'राइटर',
  developer: 'डेवलपर',
  RUNTIME: 'रनटाइम',
  MIGRATION: 'माइग्रेशन',
  MAINTAINER: 'मेंटेनर',
  CONNECT: 'CONNECT',
  READ: 'रीड',
  WRITE: 'राइट',
  DEVELOPER: 'डेवलपर',
  Public: 'सार्वजनिक',
  PUBLIC: 'PUBLIC',
  'Role membership': 'भूमिका सदस्यता',
  'No access': 'एक्सेस नहीं',
  'USAGE from': 'USAGE का स्रोत',
  'UPDATE from': 'UPDATE का स्रोत',
  'Table not visible': 'टेबल दृश्यमान नहीं',
}
