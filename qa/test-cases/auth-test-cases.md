# Study-Mind – Authentication Test Cases

## Module: Student Signup

| Test Case ID | Test Scenario | Test Data | Expected Result |
|---|---|---|---|
| AUTH-001 | Signup with valid details | Valid name, Gmail, password | Account created successfully |
| AUTH-002 | Signup with empty name | Empty name | Validation error |
| AUTH-003 | Signup with empty email | Empty email | Validation error |
| AUTH-004 | Signup with invalid email | test@yahoo.com | Gmail validation error |
| AUTH-005 | Signup with short password | abc123 | Password length error |
| AUTH-006 | Signup with duplicate email | Existing Gmail | Account already exists error |
| AUTH-007 | Signup with all fields empty | Empty values | Validation errors |

## Module: Student Login

| Test Case ID | Test Scenario | Test Data | Expected Result |
|---|---|---|---|
| AUTH-008 | Login with valid credentials | Registered Gmail and password | Dashboard opens |
| AUTH-009 | Login with incorrect password | Registered Gmail, wrong password | Error message |
| AUTH-010 | Login with unregistered email | Unknown Gmail | Login fails |
| AUTH-011 | Login with empty email | Empty email | Validation error |
| AUTH-012 | Login with empty password | Empty password | Validation error |
| AUTH-013 | Login with invalid email format | Invalid email | Validation error |

## Module: Logout

| Test Case ID | Test Scenario | Expected Result |
|---|---|---|
| AUTH-014 | Logout from dashboard | User redirected to login page |
| AUTH-015 | Open dashboard after logout | User redirected to login page |
| AUTH-016 | Refresh page after logout | Protected dashboard remains inaccessible |

## Test Execution Record

| Test Case ID | Actual Result | Status | Remarks |
|---|---|---|---|
| AUTH-001 | Not executed | Not Run | |
| AUTH-002 | Not executed | Not Run | |
| AUTH-003 | Not executed | Not Run | |
| AUTH-004 | Not executed | Not Run | |
| AUTH-005 | Not executed | Not Run | |
| AUTH-006 | Not executed | Not Run | |
| AUTH-007 | Not executed | Not Run | |
| AUTH-008 | Not executed | Not Run | |
| AUTH-009 | Not executed | Not Run | |
| AUTH-010 | Not executed | Not Run | |
| AUTH-011 | Not executed | Not Run | |
| AUTH-012 | Not executed | Not Run | |
| AUTH-013 | Not executed | Not Run | |
| AUTH-014 | Not executed | Not Run | |
| AUTH-015 | Not executed | Not Run | |
| AUTH-016 | Not executed | Not Run | |