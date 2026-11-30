-- Extra terms the organiser can add under the short deal text. Optional.
alter table user_coupons
  add column if not exists other_terms text not null default '';
