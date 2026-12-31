export type Language = 'en' | 'np'

export const LOG_TYPE_OPTIONS_BY_LANG: Record<Language, { value: string; label: string }[]> = {
  en: [
    { value: 'HARDWARE', label: 'Hardware Fault / Component Failure' },
    { value: 'SOFTWARE', label: 'Software / OS Crash / BSOD' },
    { value: 'NETWORK', label: 'Network / Connectivity Issue' },
    { value: 'PRINTER', label: 'Printer / Peripheral Issue' },
    { value: 'SECURITY', label: 'Security Patch / Antivirus Alert' },
    { value: 'MAINTENANCE', label: 'Maintenance / Servicing Request' },
    { value: 'OTHER', label: 'Other Technical Assistance' },
  ],
  np: [
    { value: 'HARDWARE', label: 'हार्डवेयर समस्या / पार्टपुर्जा खराबी (Hardware Fault)' },
    { value: 'SOFTWARE', label: 'सफ्टवेयर / अपरेटिङ सिस्टम खराबी (Software / OS Crash)' },
    { value: 'NETWORK', label: 'नेटवर्क / इन्टरनेट कनेक्टिभिटी समस्या (Network Issue)' },
    { value: 'PRINTER', label: 'प्रिन्टर / अन्य उपकरण समस्या (Printer Issue)' },
    { value: 'SECURITY', label: 'सुरक्षा / एन्टिभाइरस सतर्कता (Security / Antivirus)' },
    { value: 'MAINTENANCE', label: 'मर्मत / नियमित सर्भिसिङ अनुरोध (Maintenance Request)' },
    { value: 'OTHER', label: 'अन्य प्राविधिक सहयोग (Other Technical Assistance)' },
  ],
}

export const URGENCY_OPTIONS_BY_LANG: Record<Language, { value: string; label: string }[]> = {
  en: [
    { value: 'NORMAL', label: 'Normal / Standard' },
    { value: 'HIGH', label: 'High Priority' },
    { value: 'CRITICAL', label: 'Critical / Work Stoppage' },
    { value: 'LOW', label: 'Low' },
  ],
  np: [
    { value: 'NORMAL', label: 'सामान्य / नियमित (Normal)' },
    { value: 'HIGH', label: 'उच्च प्राथमिकता (High Priority)' },
    { value: 'CRITICAL', label: 'अति जरुरी / कार्य अवरोध (Critical)' },
    { value: 'LOW', label: 'न्यून प्राथमिकता (Low)' },
  ],
}

export const REPORT_ISSUE_TRANSLATIONS = {
  en: {
    // Header
    portalBadge: 'IT Support Portal',
    portalTitle: 'Report Device Issue',
    portalSubtitle: 'Nepal Rastra Bank • Hardware Inventory & Support Portal',
    homeBtn: 'Home',
    langToggleBtn: 'नेपाली',
    langToggleTitle: 'नेपाली भाषामा बदल्नुहोस् (Switch to Nepali)',

    // Section 1: Device Context & Search
    deviceContextTitle: 'Device Selection',
    deviceContextSubtitle: 'Search and select your computer/workstation from inventory',
    deviceSelectionLabel: 'Search Device in Inventory *',
    deviceSelectionHelp:
      'Search for your workstation by Hostname (e.g. NRB-WS-IT-01), IMS Code, Model, Department, or IP address',
    changeDeviceBtn: 'Change Device',
    enterManuallyBtn: 'Enter Manually',
    searchInInventoryBtn: 'Search in Inventory',
    manualDeviceTitle: 'Manual Device Entry',
    manualDeviceSubtitle: 'Enter workstation details manually if not registered in inventory',
    cantFindDeviceHelp: "Can't find your device in inventory?",
    enterManuallyLink: 'Enter details manually',
    backToSearchBtn: '← Back to Device Search',
    thisIsNotMyDevice: 'Enter details manually',
    enterManuallyOrNotCorrect: 'Manual entry',
    deviceHostnameLabel: 'Search Device in Inventory *',
    deviceHostnamePlaceholder:
      'Search by Hostname (e.g. NRB-WS-IT-01), IMS Code (NRB/IT/2080/042), Model, Department, or IP...',
    clearBtn: 'Clear',
    loadingDevices: 'Loading devices…',
    noDeviceMatching: 'No device matching "{query}"',
    useCustomHostname: 'Use "{query}" as custom device name →',
    unnamedHost: 'Unnamed Host',
    noIp: 'No IP',
    showingComputers: 'Showing {count} of {total} computers (scroll down for more)',
    allComputersLoaded: 'All {total} computers loaded',

    // Verified Device Card
    deviceSpecTitle: 'Device Context & Specifications',
    verifiedBadge: '✓ Verified in Inventory',
    viewSpecsBtn: 'View All Details',
    hideSpecsBtn: 'Hide Details',
    fieldHostname: 'Hostname',
    fieldImsCode: 'IMS Code',
    viewModelBrand: 'Model / Brand',
    fieldDepartment: 'Department',
    fieldProcessor: 'Processor',
    fieldRam: 'RAM Memory',
    fieldIpAddress: 'IP Address',
    fieldSerialNo: 'Serial Number',

    // Custom Hostname View
    customHostnameLabel: 'Custom Hostname / Device Name *',
    customHostnamePlaceholder:
      'Enter workstation hostname (e.g. NRB-KTM-IT-WS042 or Central-Desktop-01)',
    customImsLabel: 'IMS Code / Asset Code / IP (Optional)',
    customImsPlaceholder:
      'Enter device IMS / Asset code (e.g. NRB/IT/2080/042 or 192.0.2.88)',

    // Section 2: Reporter & Classification
    reporterSectionTitle: 'Reporter & Classification',
    reporterSectionSubtitle: 'Reporter information, activity classification, and urgency',
    reporterNameLabel: 'Staff Name *',
    reporterNamePlaceholder:
      'Enter Full name ',
    staffCodeLabel: 'Staff Code *',
    staffCodePlaceholder: 'Enter staff ID',
    departmentLabel: 'Department',
    departmentPlaceholder: 'Select department',
    categoryLabel: 'Issue Category *',
    categoryPlaceholder: 'Select Issue Category',
    urgencyLabel: 'Urgency / Severity *',
    urgencyPlaceholder: 'Select urgency level',
    phoneLabel: 'Phone Number / Extension *',
    phonePlaceholder:
      'Enter contact mobile number or office intercom extension (e.g. 9841234567 / Ext. 214)',
    emailLabel: 'Email Address (Optional)',
    emailPlaceholder: 'Enter official email address (e.g. staff.username@nrb.org.np)',

    // Section 3: Problem Description / Report Issue
    descriptionSectionTitle: 'Report Issue',
    descriptionSectionSubtitle: 'Describe what was the issue with the device',
    descriptionLabel: 'Problem Description *',
    descriptionPlaceholder:
      'Describe the issue symptoms, error codes, and steps to reproduce (e.g. Workstation crashes with BSOD stop code 0x000000D1 after Windows update, display flickering continuously, or network adapter disconnected)...',

    // Action Footer
    clearFormBtn: 'Clear Form',
    submitReportBtn: 'Submit Issue Report',
    submittingReportBtn: 'Submitting Issue Report…',

    // Success Screen
    unresolvedBadge: 'UNRESOLVED',
    copyIdBtn: 'Copy ID',
    copiedBtn: 'Copied!',
    reportedByLabel: 'Reported By',
    staffCodeSummaryLabel: 'Staff Code',
    issueCategoryLabel: 'Issue Category',
    priorityLabel: 'Priority / Urgency',
    descriptionOfActivityLabel: 'Problem Description',
    resolutionNotice:
      'Your issue has been logged into the central database. IT administrators can now view this log and record what was done.',
    reportAnotherBtn: 'Report Another Issue',
    backToHomeBtn: 'Back to Home',

    // Validation Errors
    errSelectHostname: 'Please search and select your device from the list or enter details manually',
    errEnterHostname: 'Please enter your device Hostname / Name',
    errReporterNameRequired: 'Reporter Name is required',
    errStaffCodeRequired: 'Staff Code is required',
    errCategoryRequired: 'Please select an Issue Category',
    errPhoneRequired: 'Phone / Extension number is required',
    errDescriptionRequired: 'Problem description is required',
    errDescriptionMinLength: 'Please provide a bit more detail (at least 8 characters)',

    // Hostname Modal
    modalHostnameTitle: 'Edit Workstation Hostname',
    modalHostnameSubtitle:
      'Specify or update your computer Hostname / Device Name for inventory lookup',
    modalHostnameLabel: 'Workstation Hostname / Device Name *',
    modalHostnameSuggestions: 'Hostname Suggestions',
    modalLiveDetected: '(Live Detected)',
    modalSaved: '(Saved)',
    modalReProbeHostname: 'Re-Probe Hostname',
    modalForgetHostname: 'Forget Saved Hostname',
    modalCancel: 'Cancel',
    modalSaveHostname: 'Save & Match Hostname',
    modalMatching: 'Matching…',
    errHostnameModalEmpty:
      'Please enter a valid Hostname / Device Name (e.g. Binayaks-MacBook-Air or NRB-WS-FIN-021)',

    // IP Modal
    modalIpTitle: 'Edit Ethernet / Network IP Address',
    modalIpSubtitle: 'Specify or update your workstation IPv4 address for inventory lookup',
    modalIpWarning: 'Connection Detected ({ip})',
    modalIpWarningDesc:
      'Please verify or enter your physical workstation Ethernet IPv4 address to match your inventory record.',
    modalIpLabel: 'Ethernet / Network IPv4 Address *',
    modalIpSuggestions: 'IPv4 Suggestions',
    modalLiveIp: '(Live IP)',
    modalSavedIp: '(Saved IP)',
    modalReProbeIp: 'Re-Probe IP',
    modalForgetIp: 'Forget Saved IP',
    modalSaveIp: 'Save & Match IP',
    errIpModalEmpty: 'Please enter a valid IPv4 Address (e.g. 192.0.2.88)',
    errIpModalInvalid:
      'Please enter a valid IPv4 format (e.g. 192.168.1.100 or 192.0.2.88)',
  },

  np: {
    // Header
    portalBadge: 'सूचना प्रविधि सहायता पोर्टल',
    portalTitle: 'यन्त्र समस्या दर्ता गर्नुहोस्',
    portalSubtitle: 'नेपाल राष्ट्र बैंक • हार्डवेयर सूची तथा प्राविधिक सहायता पोर्टल ',
    homeBtn: 'गृहपृष्ठ',
    langToggleBtn: 'English',
    langToggleTitle: 'अंग्रेजी भाषामा बदल्नुहोस् (Switch to English)',

    // Section 1: Device Context & Search
    deviceContextTitle: 'यन्त्र छनोट',
    deviceContextSubtitle: 'सूचीबाट आफ्नो कम्प्युटर वा वर्कस्टेशन खोजेर छनोट गर्नुहोस्',
    deviceSelectionLabel: 'सूचीबाट यन्त्र खोज्नुहोस् *',
    deviceSelectionHelp:
      'होस्टनाम (जस्तै: NRB-WS-IT-01), IMS कोड, मोडल, विभाग वा आईपी ठेगाना मार्फत कम्प्युटर खोज्नुहोस्',
    changeDeviceBtn: 'यन्त्र परिवर्तन गर्नुहोस्',
    enterManuallyBtn: 'म्यानुअल प्रविष्टि',
    searchInInventoryBtn: 'सूचीमा खोज्नुहोस्',
    manualDeviceTitle: 'म्यानुअल यन्त्र विवरण',
    manualDeviceSubtitle: 'यन्त्र सूचीमा दर्ता नभएमा म्यानुअल रूपमा विवरण भर्नुहोस्',
    cantFindDeviceHelp: 'सूचीमा आफ्नो यन्त्र फेला परेन?',
    enterManuallyLink: 'म्यानुअल विवरण भर्नुहोस्',
    backToSearchBtn: '← खोज सूचीमा फर्कनुहोस्',
    thisIsNotMyDevice: 'म्यानुअल विवरण भर्नुहोस्',
    enterManuallyOrNotCorrect: 'म्यानुअल प्रविष्टि',
    deviceHostnameLabel: 'सूचीबाट यन्त्र खोज्नुहोस् *',
    deviceHostnamePlaceholder:
      'होस्टनाम (NRB-WS-IT-01), IMS कोड, मोडल, विभाग वा आईपी मार्फत खोज्नुहोस्...',
    clearBtn: 'खाली गर्नुहोस्',
    loadingDevices: 'यन्त्रहरू लोड हुँदैछ…',
    noDeviceMatching: '"{query}" सँग मिल्ने कुनै यन्त्र फेला परेन',
    useCustomHostname: '"{query}" लाई यन्त्रको नामको रूपमा प्रयोग गर्नुहोस् →',
    unnamedHost: 'अज्ञात होस्ट',
    noIp: 'आईपी उपलब्ध छैन',
    showingComputers: 'जम्मा {total} मध्ये {count} कम्प्युटर देखाइएको छ (थप हेर्न तल स्क्रोल गर्नुहोस्)',
    allComputersLoaded: 'सबै {total} कम्प्युटरहरू देखाइएका छन्',

    // Verified Device Card
    deviceSpecTitle: 'यन्त्र विवरण तथा प्राविधिक विशेषताहरू',
    verifiedBadge: '✓ सूचीमा दर्ता प्रमाणित',
    viewSpecsBtn: 'सबै विवरण हेर्नुहोस्',
    hideSpecsBtn: 'विवरण लुकाउनुहोस्',
    fieldHostname: 'होस्टनाम',
    fieldImsCode: 'IMS कोड',
    viewModelBrand: 'मोडल / ब्रान्ड',
    fieldDepartment: 'शाखा / विभाग',
    fieldProcessor: 'प्रोसेसर (CPU)',
    fieldRam: 'र्याम (RAM)',
    fieldIpAddress: 'आईपी ठेगाना (IP)',
    fieldSerialNo: 'सिरियल नम्बर',

    // Custom Hostname View
    customHostnameLabel: 'कम्प्युटरको होस्टनाम / यन्त्रको नाम *',
    customHostnamePlaceholder:
      'कम्प्युटरको होस्टनाम प्रविष्ट गर्नुहोस् (जस्तै: NRB-KTM-IT-WS042 वा Central-Desktop-01)',
    customImsLabel: 'IMS कोड / सम्पत्ति कोड / आईपी (ऐच्छिक)',
    customImsPlaceholder:
      'यन्त्रको IMS कोड वा आईपी प्रविष्ट गर्नुहोस् (जस्तै: NRB/IT/2080/042 वा 192.0.2.88)',

    // Section 2: Reporter & Classification
    reporterSectionTitle: 'विवरणकर्ता र समस्याको वर्गीकरण',
    reporterSectionSubtitle: 'रिपोर्टकर्ताको विवरण, समस्याको प्रकार र संवेदनशीलता',
    reporterNameLabel: 'कर्मचारीको नाम *',
    reporterNamePlaceholder:
      'कर्मचारीको पूरा नाम प्रविष्ट गर्नुहोस्',
    staffCodeLabel: 'कर्मचारी नं. (Staff Code) *',
    staffCodePlaceholder: 'कर्मचारी संकेत नम्बर ',
    departmentLabel: 'शाखा / विभाग',
    departmentPlaceholder: 'शाखा / विभाग छान्नुहोस्',
    categoryLabel: 'समस्याको प्रकार *',
    categoryPlaceholder: 'Select Issue',
    urgencyLabel: 'प्राथमिकता / संवेदनशीलता *',
    urgencyPlaceholder: 'प्राथमिकता स्तर छान्नुहोस्',
    phoneLabel: 'सम्पर्क फोन / इन्टरकम एक्सटेन्सन *',
    phonePlaceholder:
      'सम्पर्क मोबाइल नम्बर वा इन्टरकम एक्सटेन्सन (जस्तै: ९८४१XXXXXX / Ext. २१४)',
    emailLabel: 'इमेल ठेगाना (ऐच्छिक)',
    emailPlaceholder: 'कार्यालयको आधिकारिक इमेल (जस्तै: staff@nrb.org.np)',

    // Section 3: Problem Description / Report Issue
    descriptionSectionTitle: 'समस्या दर्ता',
    descriptionSectionSubtitle: 'यन्त्रमा देखिएको समस्याबारे विस्तृत खुलाउनुहोस्',
    descriptionLabel: 'समस्याको विवरण (Problem Description) *',
    descriptionPlaceholder:
      'समस्याका लक्षणहरू, देखा परेका त्रुटि वा के गर्दा समस्या आयो स्पष्ट खुलाउनुहोस् (जस्तै: कम्प्युटर अचानक बन्द हुने, डिस्प्ले नआउने, प्रिन्टरले काम नगरेको वा नेटवर्क नजोडिएको)...',

    // Action Footer
    clearFormBtn: 'फारम खाली गर्नुहोस्',
    submitReportBtn: 'समस्या दर्ता गर्नुहोस्',
    submittingReportBtn: 'समस्या दर्ता हुँदैछ…',

    // Success Screen
    unresolvedBadge: 'दर्ता भयो (कारबाही बाँकी)',
    copyIdBtn: 'टिकट आइडी कपी',
    copiedBtn: 'कपी भयो!',
    reportedByLabel: 'रिपोर्ट गर्ने व्यक्ति',
    staffCodeSummaryLabel: 'कर्मचारी संकेत नं.',
    issueCategoryLabel: 'समस्याको प्रकार',
    priorityLabel: 'प्राथमिकता',
    descriptionOfActivityLabel: 'समस्याको विवरण',
    resolutionNotice:
      'तपाईंको समस्या केन्द्रीय प्रणालीमा दर्ता भएको छ। प्राविधिक टोलीले यो टिकट हेरेर यथाशीघ्र आवश्यक समाधान गर्नेछ।',
    reportAnotherBtn: 'अर्को समस्या दर्ता गर्नुहोस्',
    backToHomeBtn: 'गृहपृष्ठमा फर्कनुहोस्',

    // Validation Errors
    errSelectHostname: 'कृपया सूचीबाट आफ्नो यन्त्र छनोट गर्नुहोस् वा म्यानुअल विवरण भर्नुहोस्',
    errEnterHostname: 'कृपया कम्प्युटरको होस्टनाम वा यन्त्रको नाम प्रविष्ट गर्नुहोस्',
    errReporterNameRequired: 'रिपोर्टकर्ताको नाम अनिवार्य छ',
    errStaffCodeRequired: 'कर्मचारी संकेत नम्बर अनिवार्य छ',
    errCategoryRequired: 'कृपया समस्याको प्रकार छान्नुहोस्',
    errPhoneRequired: 'सम्पर्क फोन / एक्सटेन्सन नम्बर अनिवार्य छ',
    errDescriptionRequired: 'समस्याको विवरण अनिवार्य छ',
    errDescriptionMinLength: 'कृपया कम्तीमा ८ अक्षरमा विस्तृत विवरण खुलाउनुहोस्',

    // Hostname Modal
    modalHostnameTitle: 'कम्प्युटरको होस्टनाम परिमार्जन',
    modalHostnameSubtitle:
      'सूचीमा खोज्न आफ्नो कम्प्युटरको होस्टनाम प्रविष्ट वा परिमार्जन गर्नुहोस्',
    modalHostnameLabel: 'कम्प्युटरको होस्टनाम / यन्त्रको नाम *',
    modalHostnameSuggestions: 'सुझाइएका होस्टनामहरू',
    modalLiveDetected: '(प्रत्यक्ष पहिचान)',
    modalSaved: '(सुरक्षित)',
    modalReProbeHostname: 'पुनः होस्टनाम खोज्नुहोस्',
    modalForgetHostname: 'सुरक्षित होस्टनाम हटाउनुहोस्',
    modalCancel: 'रद्द गर्नुहोस्',
    modalSaveHostname: 'होस्टनाम सुरक्षित गरी खोज्नुहोस्',
    modalMatching: 'खोज्दैछ…',
    errHostnameModalEmpty:
      'कृपया मान्य होस्टनाम / यन्त्रको नाम प्रविष्ट गर्नुहोस् (जस्तै: Binayaks-MacBook-Air वा NRB-WS-FIN-021)',

    // IP Modal
    modalIpTitle: 'इथरनेट / नेटवर्क आईपी ठेगाना परिमार्जन',
    modalIpSubtitle: 'सूचीमा खोज्न आफ्नो वर्कस्टेशनको IPv4 ठेगाना प्रविष्ट वा परिमार्जन गर्नुहोस्',
    modalIpWarning: 'जडान पहिचान भयो ({ip})',
    modalIpWarningDesc:
      'सूचीमा दर्ता भएको यन्त्रसँग मिलाउन आफ्नो भौतिक वर्कस्टेशनको इथरनेट IPv4 ठेगाना प्रविष्ट गर्नुहोस्।',
    modalIpLabel: 'इथरनेट / नेटवर्क IPv4 ठेगाना *',
    modalIpSuggestions: 'सुझाइएका IPv4 ठेगानाहरू',
    modalLiveIp: '(प्रत्यक्ष आईपी)',
    modalSavedIp: '(सुरक्षित आईपी)',
    modalReProbeIp: 'पुनः आईपी खोज्नुहोस्',
    modalForgetIp: 'सुरक्षित आईपी हटाउनुहोस्',
    modalSaveIp: 'आईपी सुरक्षित गरी खोज्नुहोस्',
    errIpModalEmpty: 'कृपया मान्य IPv4 ठेगाना प्रविष्ट गर्नुहोस् (जस्तै: 192.0.2.88)',
    errIpModalInvalid:
      'कृपया मान्य IPv4 ढाँचा प्रविष्ट गर्नुहोस् (जस्तै: 192.168.1.100 वा 192.0.2.88)',
  },
}

export const TRACK_ISSUE_TRANSLATIONS = {
  en: {
    // Header
    portalBadge: 'IT Support Portal',
    portalTitle: 'Track Your Issue',
    portalSubtitle:
      'Enter the name and phone number you used when reporting the issue to view its current status.',
    homeBtn: 'Home',
    langToggleBtn: 'नेपाली',
    langToggleTitle: 'नेपाली भाषामा बदल्नुहोस् (Switch to Nepali)',

    // Form labels
    fullNameLabel: 'Full Name',
    fullNamePlaceholder: 'e.g. Ram Prasad Sharma',
    phoneLabel: 'Phone Number / Extension',
    phonePlaceholder: 'e.g. 9841000000',
    clearBtn: 'Clear',
    searchingBtn: 'Searching…',
    trackBtn: 'Track Issues',

    // Validation
    errNameRequired: 'Full name is required.',
    errPhoneRequired: 'Phone number is required.',

    // Fetch error fallback
    fetchErrorFallback:
      'Failed to fetch issue logs. Please check your details and try again.',

    // Results header
    noIssuesFound: 'No issues found',
    issuesFound: (count: number) => `${count} issue${count !== 1 ? 's' : ''} found`,
    showingLogsLabel: 'Showing logs reported under the provided details.',

    // Empty state
    emptyStateTitle: 'No issue logs matched the provided name and phone.',
    emptyStateSubtitle:
      'Make sure you use the exact name and phone number submitted during issue reporting.',

    // Table columns
    colDate: 'Date',
    colHostName: 'Host Name',
    colIp: 'IP',
    colIssueType: 'Issue Type',
    colIssueSummary: 'Issue Summary',
    colStatus: 'Status',
    colResolver: 'Resolver',

    // Status badges
    statusResolved: 'Resolved',
    statusInProgress: 'In Progress',
    statusReferredToDisposal: 'Referred to Disposal',
    statusUnresolved: 'Unresolved',

    // Footer
    footerNote:
      'Issue statuses are updated by IT staff. For urgent concerns, please contact the IT Department directly at',
    itEmail: 'itdept@nrb.org.np',
  },

  np: {
    // Header
    portalBadge: 'सूचना प्रविधि सहायता पोर्टल',
    portalTitle: 'आफ्नो समस्याको स्थिति हेर्नुहोस्',
    portalSubtitle:
      'समस्या दर्ता गर्दा प्रयोग गरेको नाम र फोन नम्बर प्रविष्ट गरेर अहिलेको स्थिति हेर्नुहोस्।',
    homeBtn: 'गृहपृष्ठ',
    langToggleBtn: 'English',
    langToggleTitle: 'अंग्रेजी भाषामा बदल्नुहोस् (Switch to English)',

    // Form labels
    fullNameLabel: 'पूरा नाम',
    fullNamePlaceholder: 'जस्तै: राम प्रसाद शर्मा',
    phoneLabel: 'फोन नम्बर / एक्सटेन्सन',
    phonePlaceholder: 'जस्तै: ९८४१०००००',
    clearBtn: 'खाली गर्नुहोस्',
    searchingBtn: 'खोज्दैछ…',
    trackBtn: 'समस्या खोज्नुहोस्',

    // Validation
    errNameRequired: 'पूरा नाम अनिवार्य छ।',
    errPhoneRequired: 'फोन नम्बर अनिवार्य छ।',

    // Fetch error fallback
    fetchErrorFallback:
      'समस्याको लग प्राप्त गर्न असफल भयो। कृपया आफ्नो विवरण जाँच गरेर पुनः प्रयास गर्नुहोस्।',

    // Results header
    noIssuesFound: 'कुनै समस्या फेला परेन',
    issuesFound: (count: number) => `${count} वटा समस्या फेला पर्‍यो`,
    showingLogsLabel: 'प्रदान गरिएको विवरण अन्तर्गत दर्ता भएका लगहरू देखाइएका छन्।',

    // Empty state
    emptyStateTitle: 'प्रदान गरिएको नाम र फोन नम्बरसँग मिल्ने कुनै लग फेला परेन।',
    emptyStateSubtitle:
      'समस्या दर्ता गर्दा प्रयोग गरेको ठ्याक्कै नाम र फोन नम्बर प्रयोग गर्नुहोस्।',

    // Table columns
    colDate: 'मिति',
    colHostName: 'होस्ट नाम',
    colIp: 'आईपी',
    colIssueType: 'समस्याको प्रकार',
    colIssueSummary: 'समस्याको सारांश',
    colStatus: 'स्थिति',
    colResolver: 'समाधानकर्ता',

    // Status badges
    statusResolved: 'समाधान भयो',
    statusInProgress: 'प्रक्रियामा छ',
    statusReferredToDisposal: 'निस्तारणमा पठाइयो',
    statusUnresolved: 'समाधान बाँकी',

    // Footer
    footerNote:
      'समस्याको स्थिति IT कर्मचारीले अद्यावधिक गर्छन्। अत्यावश्यक परेमा IT विभागमा सम्पर्क गर्नुहोस्:',
    itEmail: 'itdept@nrb.org.np',
  },
}
