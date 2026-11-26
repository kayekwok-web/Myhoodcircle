-- Existing rows: keep only plain http(s) activity links. Anything else
-- (javascript:, data:, whitespace tricks, malformed values) is cleared.
update user_activities
set source_url = ''
where source_url is not null
  and source_url <> ''
  and source_url !~* '^https?://[^[:space:][:cntrl:]]+$';
