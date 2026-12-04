# Auron CFO Copilot

Full-stack financial intelligence, cash-flow forecasting, and CFO decision-support platform built with React (Vite), Django (DRF), and the Auron CFO Data Engine.

## Quick Verification
1. Backend: cd backend && python manage.py migrate && python manage.py check && python manage.py test
2. Data Engine: cd auron-cfo-data-engine && python -m pytest
3. Frontend: cd frontend && npm install && npm run build

## Demo workspace approval
Demo requests remain pending until a Platform Super Admin approves them and enters the required organization settings. Approval creates a free 30-day demo workspace and emails a one-time password-setup link; passwords are never emailed. The signed-in dashboard shows the remaining demo time, current usage, and demo limits: up to 3 users including the owner, 10 imports/month, 1 branch, 3 departments, 100 AI questions/month, 7- and 30-day forecasts, and CSV exports. Paid Starter is ₹1,499/month and includes up to 7 additional team members (owner excluded), 10 imports/month, 3 branches, 4 departments, 100 AI questions/month, 7- and 30-day forecasts, and CSV exports. Users must choose and pay for a plan to continue after the demo. The setup link expires after seven days and can be resent from the Super Admin dashboard.

Local development defaults `FRONTEND_URL` to `http://localhost:5173`, so demo setup, invitation, and successful-payment registration links open the local frontend. For deployment, configure `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD`, and set `FRONTEND_URL` to the deployed frontend URL; otherwise email links will point to localhost. If email delivery fails, approval is rolled back and the dashboard displays the error.

Paid subscription registration uses Resend when `RESEND_API_KEY` is configured and falls back to the Django email backend otherwise. Super Admins can resend a registration link from Subscription Purchases when a verified payment has not completed registration. After organization registration, a Super Admin must approve the organization before its paid plan is activated.

Run `python manage.py migrate` after pulling backend changes so the demo workspace setup table exists before loading demo requests in the Super Admin dashboard.
