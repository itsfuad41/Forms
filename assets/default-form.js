var DEFAULT_FORM = {
 "title": "GHIT | GOLDEN HARVEST INFOTECH Ltd.",
 "description": "GOLDEN HARVEST INFOTECH  Ltd.\nEmployee (Operator) Information Form",
 "settings": {
  "themeColor": "#673ab7",
  "progressBar": true,
  "accepting": true,
  "shuffle": false,
  "confirmation": "Your response has been recorded.",
  "closedMessage": "This form is no longer accepting responses.",
  "anotherLink": true
 },
 "sections": [
  {
   "id": "s_start",
   "title": "",
   "description": "",
   "after": "next",
   "items": [
    {
     "id": "q1",
     "type": "short",
     "title": "Email",
     "required": true,
     "validation": {
      "kind": "email"
     },
     "role": "email"
    },
    {
     "id": "t1",
     "type": "title",
     "title": "Personal Information",
     "description": ""
    },
    {
     "id": "q2",
     "type": "dropdown",
     "title": "Operator Type",
     "required": true,
     "options": [
      {
       "label": "New Joining",
       "goto": "s_op"
      },
      {
       "label": "Re joining (Old Operator)",
       "goto": "s_old"
      }
     ]
    }
   ]
  },
  {
   "id": "s_old",
   "title": "Old Operator Section",
   "description": "",
   "after": "next",
   "items": [
    {
     "id": "q3",
     "type": "file",
     "title": "Rejoining Aplication",
     "required": true,
     "fileTypes": [
      "pdf",
      "image"
     ],
     "maxFiles": 1,
     "maxSizeMB": 10
    }
   ]
  },
  {
   "id": "s_op",
   "title": "Operator Section",
   "description": "",
   "after": "next",
   "items": [
    {
     "id": "q4",
     "type": "short",
     "title": "Operator Id.",
     "required": true,
     "role": "operatorId"
    },
    {
     "id": "q5",
     "type": "short",
     "title": "Full Name",
     "required": true,
     "role": "name"
    },
    {
     "id": "q6",
     "type": "file",
     "title": "Add Passport Size Photo (.jpeg) of Your Own.",
     "required": true,
     "fileTypes": [
      "image"
     ],
     "maxFiles": 1,
     "maxSizeMB": 10
    },
    {
     "id": "q7",
     "type": "short",
     "title": "Project Name",
     "required": true
    },
    {
     "id": "q8",
     "type": "date",
     "title": "Joining Date",
     "required": true
    },
    {
     "id": "q9",
     "type": "dropdown",
     "title": "Shift",
     "required": true,
     "options": [
      {
       "label": "Morning"
      },
      {
       "label": "Evening"
      }
     ]
    },
    {
     "id": "q10",
     "type": "short",
     "title": "Father's Name",
     "required": true
    },
    {
     "id": "q11",
     "type": "short",
     "title": "Mother's Name",
     "required": true
    },
    {
     "id": "q12",
     "type": "short",
     "title": "Personal Cell Number",
     "required": true
    },
    {
     "id": "q13",
     "type": "short",
     "title": "bKash Number",
     "required": true
    },
    {
     "id": "q14",
     "type": "short",
     "title": "e-mail Address",
     "required": true
    },
    {
     "id": "q15",
     "type": "dropdown",
     "title": "NID/Birth Cirtificate",
     "required": true,
     "options": [
      {
       "label": "NID",
       "goto": "s_nid"
      },
      {
       "label": "Birth Cirtificate",
       "goto": "s_birth"
      }
     ]
    }
   ]
  },
  {
   "id": "s_nid",
   "title": "Verifications",
   "description": "",
   "after": "s_addr",
   "items": [
    {
     "id": "q16",
     "type": "short",
     "title": "National ID Number",
     "required": true
    },
    {
     "id": "q17",
     "type": "file",
     "title": "NID Front and Back in One Page as PDF",
     "required": true,
     "fileTypes": [
      "pdf"
     ],
     "maxFiles": 1,
     "maxSizeMB": 10
    }
   ]
  },
  {
   "id": "s_birth",
   "title": "Verifications",
   "description": "",
   "after": "s_addr",
   "items": [
    {
     "id": "q18",
     "type": "short",
     "title": "Birth Certificate",
     "required": true
    },
    {
     "id": "q19",
     "type": "file",
     "title": "Birth Certificate as PDF",
     "required": true,
     "fileTypes": [
      "pdf"
     ],
     "maxFiles": 1,
     "maxSizeMB": 10
    }
   ]
  },
  {
   "id": "s_addr",
   "title": "Addresses",
   "description": "",
   "after": "next",
   "items": [
    {
     "id": "q20",
     "type": "paragraph",
     "title": "Present Address",
     "required": true
    },
    {
     "id": "q21",
     "type": "paragraph",
     "title": "Permanent Address",
     "required": true
    }
   ]
  },
  {
   "id": "s_demo",
   "title": "Demographics",
   "description": "",
   "after": "next",
   "items": [
    {
     "id": "q22",
     "type": "date",
     "title": "Date of Birth",
     "required": true
    },
    {
     "id": "q23",
     "type": "radio",
     "title": "Sex",
     "required": true,
     "options": [
      {
       "label": "Male"
      },
      {
       "label": "Female"
      }
     ]
    },
    {
     "id": "q24",
     "type": "short",
     "title": "Nationality",
     "required": true
    },
    {
     "id": "q25",
     "type": "radio",
     "title": "Blood Group",
     "required": true,
     "options": [
      {
       "label": "A+"
      },
      {
       "label": "A-"
      },
      {
       "label": "B+"
      },
      {
       "label": "B-"
      },
      {
       "label": "AB+"
      },
      {
       "label": "AB-"
      },
      {
       "label": "O+"
      },
      {
       "label": "O-"
      }
     ]
    },
    {
     "id": "q26",
     "type": "short",
     "title": "Religion",
     "required": true
    }
   ]
  },
  {
   "id": "s_fam",
   "title": "Family Status",
   "description": "",
   "after": "next",
   "items": [
    {
     "id": "q27",
     "type": "short",
     "title": "Marital Status",
     "required": true
    },
    {
     "id": "q28",
     "type": "short",
     "title": "Spouse's Name",
     "required": false
    },
    {
     "id": "q29",
     "type": "short",
     "title": "Spouse's Contact Number",
     "required": false
    },
    {
     "id": "q30",
     "type": "short",
     "title": "Spouse's Profession",
     "required": false
    },
    {
     "id": "q31",
     "type": "short",
     "title": "No. of Children (if any)",
     "required": false
    },
    {
     "id": "q32",
     "type": "short",
     "title": "Children name",
     "required": false
    },
    {
     "id": "q33",
     "type": "date",
     "title": "Children date of Birth",
     "required": false
    },
    {
     "id": "q34",
     "type": "short",
     "title": "Emergency Contact Person Name",
     "required": true
    },
    {
     "id": "q35",
     "type": "short",
     "title": "Emergency Person Contact Number",
     "required": true
    },
    {
     "id": "q36",
     "type": "short",
     "title": "Relation with Emergency Contact Person",
     "required": true
    }
   ]
  },
  {
   "id": "s_edu",
   "title": "Education (Last Mentioned in Reverse Chronological)",
   "description": "",
   "after": "next",
   "items": [
    {
     "id": "q37",
     "type": "short",
     "title": "Name of the School/College/University",
     "required": true
    },
    {
     "id": "q38",
     "type": "short",
     "title": "Passing  Year",
     "required": true
    },
    {
     "id": "q39",
     "type": "short",
     "title": "Degree",
     "required": true
    },
    {
     "id": "q40",
     "type": "short",
     "title": "Division/class/Grade",
     "required": true
    },
    {
     "id": "q41",
     "type": "file",
     "title": "Latest Educational Certificate as PDF",
     "required": true,
     "fileTypes": [
      "pdf"
     ],
     "maxFiles": 1,
     "maxSizeMB": 10
    }
   ]
  },
  {
   "id": "s_dec",
   "title": "Declaration",
   "description": "I __________________ hereby declare that the information in this application is accurate and completed to my knowledge and belief and I have not knowingly withheld any information, which, if disclosed, would affect my application unfavorably. I shall be deemed to have been guilty of gross default, misconduct in the event of my appointment with Golden Harvest Info Tech Ltd if, at any future date, it is found that my declaration as above is false or materially incorrect in any respect and in that case my service with the company will be liable to be terminated, without notice or payment of benefit whatsoever. In the event of being selected for employment with Golden Harvest Info Tech Ltd, I agree to abide by the rules and regulations of the company, which may be in force from time to time.",
   "after": "next",
   "items": [
    {
     "id": "q44",
     "type": "inline",
     "title": "Operator Name (signature)",
     "required": true
    },
    {
     "id": "q42",
     "type": "file",
     "title": "Upload A Photo Of Your Signature With Date (optional)",
     "required": false,
     "fileTypes": [
      "image"
     ],
     "maxFiles": 1,
     "maxSizeMB": 10
    },
    {
     "id": "q43",
     "type": "file",
     "title": "Updated CV as PDF",
     "required": true,
     "fileTypes": [
      "pdf"
     ],
     "maxFiles": 1,
     "maxSizeMB": 10
    }
   ]
  }
 ]
};
