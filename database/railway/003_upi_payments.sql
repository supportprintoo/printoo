-- Direct UPI intent payment support for existing Printoo Railway databases.
-- Safe to run after 001_printoo_schema.sql and 002_shop_payment_details.sql.

alter table public.shop_payment_details drop constraint if exists shop_payment_details_method_check;
alter table public.shop_payment_details add constraint shop_payment_details_method_check check (method in ('upi', 'bank', 'qr'));

alter table public.payments drop constraint if exists payments_provider_check;
alter table public.payments add constraint payments_provider_check check (provider in ('razorpay', 'counter', 'upi'));
