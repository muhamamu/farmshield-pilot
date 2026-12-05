# Cloud-cover outlook

The requested history-based estimate is a deliberately simple, unvalidated baseline.
For the selected location, FarmShield asks Visual Crossing Weather for daily cloudcover percentages
in the previous 14 complete WAT dates, using a rounded regional point and six-hour
server caching. Only historical observation-labelled records are eligible; duplicate dates,
invalid dates, future dates, missing values, strings and values outside
0–100 are excluded. At least five valid days within the latest seven-calendar-day
window are required; the latest record must be no more than seven days old.

The mean gives weights 7 to the most recent date, 6 to the day before, down to 1.
That same average is carried forward for the next three dates. The UI calls it an
experimental recent-average estimate, displays source dates and age, and states that
predictive accuracy is unvalidated. Observed minimum/maximum is historical variation,
not a prediction interval or calibrated probability. Cloud cover is not rain probability.

When history is absent, stale or insufficient, no history-based percentages are
invented. MET Norway daily cloud cover may be displayed instead, explicitly labelled
Weather model. It uses duration-weighted cloud_area_fraction samples over complete
UTC days (01:00–01:00 WAT); gaps or invalid units leave values unavailable.

NASA POWER returned insufficient recent data at the tested point. Visual Crossing
returned all seven recent dates for a rounded Kano regional point on 4 December 2026.
Free access uses IP-based fair-use limits; attribution is displayed near the data.
The source describes regional historical weather, not a measurement over a specific farm.
The app sends regional coordinates through its backend and never uses whole-scene
Sentinel cloud percentages as local weather history. Tests use isolated fixtures.

Sources checked:
- https://www.visualcrossing.com/resources/documentation/weather-api/timeline-weather-api/
- https://www.visualcrossing.com/resources/documentation/weather-api/free-weather-api-no-key/
- https://docs.api.met.no/doc/locationforecast/datamodel.html

Browser interaction verification is unavailable in this session. Build and regression
checks run on Vercel before deployment; live API responses are checked separately.
