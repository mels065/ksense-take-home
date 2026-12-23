# Healthcare API Assessment



## AI Usage
* Used GitHub CoPilot to:
  * Generate initial boilerplate for dashboard to view data response from API.
  * Create automated tests.
  * Renamed `scoreBloodPressure` method (was initially `checkBloodPressure`).
* Things that were changed from generated code:
  * I moved the interfaces from `App.tsx` to `interfaces.d.ts`, which I thought would be a better place for them to live since I was planning on creating more interfaces as I expanded my work.
  * Minor, but I noticed that the generated test for blood pressure labeled the stages one level above what they should have been, so updated those to reflect their true levels.
  * I didn't like the fact that the `createPatient` function in `PatientUtils.test.ts` wasn't using a default value for `bloodPressure`, so asked CoPilot to update this.
  * I asked CoPilot to extract the API logic to a service module called `HealthcareAPI`, and to also add retry capability. I also had it write tests and I manually scanned the code to determine if everything matched the instructions.

## Notes
* It didn't seem to be indicated in the instructions, but I'm assuming that a patient that is both high risk and has a fever should be triaged into both `high_risk_patients` and `fever_patients`.
* I will use my first submission attempt to test my assumptions and adjust if needed.