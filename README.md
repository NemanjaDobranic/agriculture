# Agriculture

A web application for monitoring agrometeorological conditions on crop production land. Sensor measurements are pulled from the **ThingSpeak** IoT platform into a local database and shown as charts, so producers and their advisors can follow conditions on each plot.

Built with **React, Flask and MySQL**.

## Features

- **Accounts and roles.** Registration, login and password reset by email. Three roles: producer, advisor and administrator, each with its own home screen.
- **Land management.** Producers add, edit and delete their plots, with crop, land type and location picked on a Google map.
- **ThingSpeak integration.** A plot is linked to a ThingSpeak channel. A background job fetches new measurements on a schedule and stores them in MySQL.
- **Data analysis.** Measurements are drawn as time series charts with zoom and pan.
- **Advisors.** An administrator assigns plots to advisors, who then see the data for those plots.
- **Administration.** Searchable, filterable tables for managing users and all registered land.

## Screenshots

The interface is in Serbian.

### Login

![Login](./screenshots/login.png)

### Producer: land overview

![Land overview](./screenshots/lands.png)

### Data analysis

![Data analysis](./screenshots/data-analysis.png)

### Administrator: all land and advisor assignment

![Administrator view](./screenshots/admin-lands.png)

## Tech stack

| Layer | Tools |
|---|---|
| Frontend | React 17, React Router 5, React Bootstrap, `react-table` |
| Charts and maps | Chart.js with the zoom plugin, Google Maps (`@react-google-maps/api`) |
| Backend | Flask, Flask-MySQLdb, Flask-Mail, Flask-CORS, APScheduler |
| Database | MySQL |
| IoT | ThingSpeak REST API |

## Project structure

```
api/              Flask API
├── app.py                routes
├── model*.py             database queries, grouped by feature
├── thingSpeak.py         ThingSpeak sync
├── databaseinit.py       MySQL connection settings
└── emailinit.py          mail settings
src/              React app, one folder per feature
agriculture.sql   database dump
```

## Getting started

Requirements: Node.js, Python 3 and MySQL.

```bash
git clone https://github.com/NemanjaDobranic/agriculture.git
cd agriculture
```

Create the database and import the dump:

```bash
mysql -u root -p -e "CREATE DATABASE agriculture"
```

```bash
mysql -u root -p agriculture < agriculture.sql
```

Set your MySQL credentials in `api/databaseinit.py` and the sender address in `api/emailinit.py`. The mail password is read from the `MAIL_PASSWORD` environment variable. The Google Maps key is read from `REACT_APP_GOOGLE_MAPS_API_KEY`, which you can put in a `.env.local` file in the repository root.

Install the backend dependencies and start the API on `http://127.0.0.1:5000`:

```bash
pip install flask flask-cors flask-mysqldb flask-mail apscheduler
```

```bash
npm run start-api
```

In a second terminal, install the frontend dependencies and start the app on `http://localhost:3000`:

```bash
npm install
```

```bash
npm start
```
