# Getting to Pomona College

A dashboard that helps Pomona College faculty and staff find ways to get to campus without driving alone: walking, biking, Foothill Transit buses, Metrolink, and carpooling, along with the incentives Pomona offers.

**Live site:** https://frankilicious1.github.io/commute-dashboard/

DS 190 capstone project by Frank Wiercigroch, with the Pomona College Sustainability Office.

## Data

- **Commute patterns:** Pomona's FY26 commute survey, shown only as area-level summaries. Areas appear only if they have 10+ respondents; percentages are rounded to the nearest 10%. No individual survey responses are in this repository.
- **Transit routes** (`app/area_transit.csv`): direct, no-transfer routes from each area to campus, built from the public Foothill Transit and Metrolink GTFS schedules. Times are approximate.
- **Goals and emissions shares:** Pomona College 2026 Sustainability Annual Report.

## Run it locally

```bash
cd FrontEnd
npx pnpm@10.34.3 install
npx pnpm@10.34.3 run dev        # development server
npx pnpm@10.34.3 run build:gh   # production build for GitHub Pages, output in FrontEnd/dist
```
