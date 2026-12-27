-- Sales added by hand in Sales and purchases (animals sold before sales were recorded, or marked Sold on their page).
-- Safe to run again.
alter table sales drop constraint if exists sales_kind_check;
alter table sales add constraint sales_kind_check check (kind in ('pdf', 'handover', 'manual'));
