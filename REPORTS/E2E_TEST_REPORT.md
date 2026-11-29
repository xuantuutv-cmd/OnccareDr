# E2E Test Report

Status: PARTIALLY EXECUTED / BLOCKED FOR AUTHENTICATED FLOWS.

Executed:
- Static app served at `http://localhost:4173/`.
- Browser reached the login screen.
- Firestore Emulator smoke test passed with demo project `demo-oncocare`.
- Auth emulator was not started because `firebase.json` has no Auth emulator configuration.

Browser console showed App Check reCAPTCHA errors and popup-closed login errors; authenticated UI flows could not be exercised without a test Auth emulator/account. No Production Firebase data was read or written. Remaining coverage includes authentication lifecycle, patient A/B switching, IHC, diagnosis, TNM, dose persistence, cycle edit/postpone/delete, toxicity, analytics and logout/login.
