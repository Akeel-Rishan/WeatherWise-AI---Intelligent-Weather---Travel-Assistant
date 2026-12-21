# Provider fixtures

The local upstream server reuses the committed Open-Meteo and Nominatim captures under the source modules. The Colombo forecast timestamps start on 19 December 2026. Historical dates in the archive begin on 1 December 2026. The fixture metadata supplies the prediction dates. The exact capture dates of the geocoding examples are unavailable.

The tests use pinned dates and loopback HTTP. Record any new capture date when refreshing the reference JSON and review the diff before committing it.
