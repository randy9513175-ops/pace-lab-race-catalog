# PACE LAB public race catalog

Public Taiwan race-calendar facts and the weekly updater. No accounts, passwords, personal race results, Firebase configuration or deployment credentials are included.

- Scheduled Monday 05:17 Asia/Taipei (Sunday 21:17 UTC). GitHub may delay scheduled runs.
- Refresh previous/current/next years weekly, and 2018 onward during the first week of each month. Retain historical events.
- Publish only event-catalog.json and catalog-status.json on the race-catalog-data branch. No app deployment.
- On a source failure retain the previous catalog and publish an error status.
- Source: [Marathon's World public calendar](https://www.marathonsworld.com/artapp/racelist.php?p=1). Confirm details with event organizers.

Tests: node --test tests/catalog-update.test.mjs

The public helper modules under public/ support catalog autofill regression tests. They contain no user data.
