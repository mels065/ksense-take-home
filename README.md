# Healthcare API Assessment



## AI Usage
* Used GitHub CoPilot to:
  * Generate initial boilerplate for dashboard to view data response from API.
  * Create automated tests.
  * Rename `scoreBloodPressure` method (was initially `checkBloodPressure`).
  * I asked CoPilot to extract the API logic to a service module called `HealthcareAPI`, and to also add retry capability. I also had it write tests and I manually scanned the code to determine if everything matched the instructions.
  * I had CoPilot generate logic for exporting a JSON file using Blobs.
  * Style the export JSON widget to match the theme of the dashboard.
  * Iron out the code for better rate limit handling and handling malformed data.
* Things that were changed from generated code:
  * I moved the interfaces from `App.tsx` to `interfaces.d.ts`, which I thought would be a better place for them to live since I was planning on creating more interfaces as I expanded my work.
  * Minor, but I noticed that the generated tests for blood pressure labeled the stages one level above what they should have been (e.g. CoPilot labeled what should have been Stage 2 as Stage 3), so updated those to reflect their true levels.
  * I used CoPilot to update the `createPatient` helper function in `PatientUtils.test.ts` to use an opts object for more flexible, optional variable conventions.

## How I Verified This
* I examined the Network tab to determine if all data was received. Setting the limit to 20 and knowing there would be around 50 patients, I knew that there would have to be 3 pages in total that would need to be successfully retrieved.
* I utilized a button that exported the triaged data into a JSON file and examined the results, knowing that the records returned were likely to be less than the total data (since not all patient records will meet the conditions outlined).
* Using the dashboard, I navigated several times across pages and also generated JSON files to determine if everything performed consistently.
* I noticed that a patient who should be high risk wasn't being sorted into that array, so I added a temporary functionality to the export button to export the data for all the patients before the triage was operated on. My goal was to examine the data myself to see if something stood out and required some additional work.
  * It seems I misunderstood some detail in the instructions. I initially interpreted it to mean that the patient overall receives a score of 0 if any part of their data is malformed. However, it seems that what was actually meant is that the malformed data point is what receives the score of 0; if any other parts of the data are valid, they should still be counted. Resolving this has resulted in the missing patient showing up in the high risk array, and a perfect score from the evaluator.
