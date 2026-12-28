# Road lines

`road-lines.json` holds the roads a bus takes from one stop to the next. Each key is two stop codes, from and to; each value is a line in Google's encoded polyline format, to 5 decimals.

The roads are from OpenStreetMap, © OpenStreetMap contributors: https://www.openstreetmap.org/copyright

This file is made available under the Open Database License: https://opendatacommons.org/licenses/odbl/1-0/. Any rights in individual contents of the database are licensed under the Database Contents License: https://opendatacommons.org/licenses/dbcl/1-0/

It is kept apart from the other data in this project, which does not come from OpenStreetMap. `npm run roads` makes it again.
