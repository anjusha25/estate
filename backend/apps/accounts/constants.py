"""
Canonical constants for the 7 remaining business divisions, subsections, and customer classifications.
Used by backend RBAC validation and permission catalog endpoints.
(Legacy app names `marketing` and `administration` are preserved internally for migration compatibility.
Former Divisions 05, 06, 08, and 10 were removed.)
"""

CUSTOMER_CLASSIFICATIONS = (
    "buyer",
    "seller",
    "tenant",
    "landlord",
    "property_owner",
)

DIVISIONS_CATALOG = {
    "01": {
        "code": "01",
        "display_code": "01",
        "name": "Property Marketplace & Listings",
        "subsections": {
            "01.1": "Manage Property Listings",
            "01.2": "Property Categories & Classification",
            "01.3": "Property Search & Discovery",
            "01.5": "Featured & Promoted Listings",
            "01.6": "Property Enquiries & Visit Requests",
            "01.7": "Listing Performance",
        },
    },
    "02": {
        "code": "02",
        "display_code": "02",
        "name": "Property & Asset Management",
        "subsections": {
            "02.1": "Property Portfolio",
        },
    },
    "03": {
        "code": "03",
        "display_code": "03",
        "name": "CRM & Customer Management",
        "subsections": {
            "03.1": "Customer Management",
            "03.3": "Enquiry Management",
        },
    },
    "04": {
        "code": "04",
        "display_code": "04",
        "name": "Rental & Lease Management",
        "subsections": {
            "04.1": "Available Properties",
            "04.2": "Occupied Properties",
        },
    },
    "07": {
        "code": "07",
        "display_code": "05",
        "name": "Finance, Accounting & Investment Management",
        "subsections": {
            "07.1": "Finance Dashboard",
            "07.2": "Company Income",
            "07.3": "Company Expenses & Payments",
        },
    },
    "09": {
        "code": "09",
        "display_code": "06",
        "name": "Marketing, Advertising & Service Marketplace",
        "subsections": {
            "09.1": "Campaigns & Advertisements",
            "09.2": "Enquiries",
        },
    },
    "11": {
        "code": "11",
        "display_code": "07",
        "name": "Administration",
        "subsections": {
            "11.3": "Employee Management",
        },
    },
}

PLATFORM_ONLY_SUBSECTIONS = {"11.1"}
COMPANY_PRIVATE_DIVISIONS = {"02", "03", "04", "07", "09"}


def is_valid_division(division_code: str) -> bool:
    return division_code in DIVISIONS_CATALOG


def is_valid_subsection(division_code: str, subsection_code: str) -> bool:
    if not subsection_code:
        return True
    division = DIVISIONS_CATALOG.get(division_code)
    if not division:
        return False
    return subsection_code in division["subsections"]
