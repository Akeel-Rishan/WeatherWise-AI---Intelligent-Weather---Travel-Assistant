# Weather History management

## Find a record

Open **Weather History → Saved records**. Search matches place, region, country and notes. Unit filters select the unit stored with each record. Date filters include any record whose date range overlaps the selected dates, including an endpoint on the same day. The query string preserves the controls for sharing and reloads.

Open a row or card to see notes, source, timezone, timestamps and stored readings. All temperature symbols come from the record. **Open in Explorer** shares the place and dates. The Explorer uses the viewer’s selected unit, so select the saved record’s unit in the Explorer when comparing values.

## Edit and refresh

The editor sends only changed fields. Changes to notes and location labels use the stored measurements. A change to four-decimal coordinates, dates or unit makes the API fetch the weather again. The editor indicates when this will happen and shows the updated record after a successful response. A collision links to the existing record. Leaving an edited draft prompts for discard confirmation.

**Refresh data** fetches the weather for the stored place, dates and unit. A successful refresh replaces the displayed readings and highlights the fetched timestamp. If the provider is unavailable, the existing record and readings remain available. A record with unreadable stored weather can be repaired by refreshing it.

## Delete

Use **Delete** and confirm the location, dates and unit in the alert dialog. Once confirmed by the server, the record disappears and its Explorer saved indicator clears within the session. If the current page loses its last item, the list moves to the last available page. A delete from the detail view returns to the list query saved in the current tab.
