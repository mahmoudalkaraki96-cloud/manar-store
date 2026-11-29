# Platform console 0.8.0

The platform console has its own release number in platform/control/settings.json.
The store VERSION and store deployments are independent of this release.

- Store licenses are recorded in the control database, with activation, expiration, last renewal and an audit entry. Expiration is informational.
- The platform workflow reads the file_size metadata of each registered D1 database. It stores one sample per day for 90 days in the control database.
- The dashboard shows the latest sample, remaining capacity, and up to 31 daily samples. The paid ceiling is displayed as 10 GB, with warning at 75% and critical at 90%. These are storage indicators only.
- Bootstrap applies the additive control schema and deploys the platform Worker. The initial size check then runs with the existing Cloudflare workflow credential.
- Store suspension needs a verified enforcement path on the public storefront. This release does not offer a status-only suspension control.
