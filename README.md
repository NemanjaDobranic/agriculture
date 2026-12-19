# AgroMonitor

**English** · [Srpski](#srpski)

A dashboard for monitoring agrometeorological conditions on crop production land. Producers follow sensor readings and yield for each plot, advisors follow the plots assigned to them, and an administrator oversees everything.

**Live demo:** https://nemanjadobranic.github.io/agriculture/

Built with **Angular 19, TypeScript and Apache ECharts**. The whole interface, including every chart, is available in **English and Serbian** and switches without a reload.

![Dashboard](./screenshots/dashboard-en.png)

## Charts

| Chart | Where | What it shows |
|---|---|---|
| Dual-axis area and line | Dashboard | Air temperature and humidity over the last 7 days, averaged across plots |
| Donut | Dashboard | Area by crop, with the total in the centre |
| Grouped bars | Dashboard | Expected and realized yield per plot; plots below plan are highlighted |
| Horizontal bars with a threshold line | Dashboard | Current soil moisture per plot against the dry threshold |
| Multi-series timeline with zoom | Plot analytics | Air and soil temperature, air humidity and soil moisture; series can be switched on and off |
| Gauges | Plot analytics | Current air temperature, humidity, soil moisture and wind |
| Heatmap | Plot analytics | Air temperature by hour of day over the last 14 days |
| Area and line | Plot analytics | Daylight intensity and wind speed |

Tooltips, axis labels, dates and number formats follow the selected language.

## Features

- **Three roles.** Producer, advisor and administrator each see a different set of plots and actions.
- **Dashboard.** Key figures, four charts and a list of plots that need attention (dry soil, high temperature, yield below plan).
- **Plot analytics.** Period switch (24 hours, 7 days, 30 days), zoomable timeline and a statistics table with minimum, average, maximum and current value per sensor.
- **Plot management.** Sortable and filterable table, add and edit forms with validation, delete with confirmation.
- **Advisor assignment.** The administrator assigns an advisor to each plot from the table.
- **Two languages.** English and Serbian. The Serbian dictionary is type-checked against the English one, so a missing translation fails the build.

## Screenshots

### Plot analytics

![Plot analytics](./screenshots/analytics-en.png)

### Land plots, administrator view

![Land plots](./screenshots/lands-en.png)

### Add a plot, with validation

![Add plot form](./screenshots/form-en.png)

### Sign in

![Sign in](./screenshots/login-en.png)

## Tech stack

| Layer | Tools |
|---|---|
| Web client | Angular 19 (standalone components, signals, lazy routes, reactive forms), TypeScript, SCSS |
| Charts | Apache ECharts 6, tree-shaken modules |
| Tests | Jasmine and Karma |
| Original backend | Flask, MySQL, ThingSpeak REST API |

## Project structure

```
web/                 Angular client
└── src/app/
    ├── core/          models, demo data, statistics, translations, state
    ├── pages/         login, dashboard, plots, plot analytics, plot form
    └── shared/        chart directive, chart theme, language switch
api/                 Flask API from the original version
legacy-react/        first version of the client (React 17)
agriculture.sql      database dump for the Flask API
```

## Getting started

Requirements: Node.js 20.11 or newer.

```bash
git clone https://github.com/NemanjaDobranic/agriculture.git
```

```bash
cd agriculture/web
```

```bash
npm install
```

```bash
npm start
```

The app runs on `http://localhost:4200`. Pick one of the three demo accounts on the sign-in screen.

Run the unit tests:

```bash
npm test
```

## About the data

The Angular client runs entirely in the browser. Sensor readings are **simulated**: a seeded generator produces 30 days of hourly values per plot, with a daily temperature cycle, rain events and irrigation for greenhouses. Changes you make (adding a plot, assigning an advisor) reset when the page reloads.

The client is not connected to the Flask API yet. All state lives in one class, `web/src/app/core/store.ts`, which is the place to add the HTTP calls.

## Original version

The project started as a React, Flask and MySQL application that pulls measurements from the ThingSpeak IoT platform into a database. That code is kept:

- `api/` is the Flask API. Set the MySQL credentials in `api/databaseinit.py`. The mail password is read from the `MAIL_PASSWORD` environment variable.
- `legacy-react/` is the React client. It reads the Google Maps key from `REACT_APP_GOOGLE_MAPS_API_KEY`.
- `agriculture.sql` is the database dump.

To run it, import the dump into a MySQL database named `agriculture`, install the Python packages (`flask flask-cors flask-mysqldb flask-mail apscheduler`), then run `npm install`, `npm run start-api` and `npm start` inside `legacy-react/`.

---

## Srpski

[English](#agromonitor) · **Srpski**

Kontrolna tabla za praćenje agrometeoroloških uslova na površinama pod biljnom proizvodnjom. Proizvođač prati očitanja senzora i prinos za svaku površinu, savjetodavac prati površine koje su mu dodijeljene, a administrator vidi sve.

**Demo:** https://nemanjadobranic.github.io/agriculture/

Urađeno u tehnologijama **Angular 19, TypeScript i Apache ECharts**. Cijeli interfejs, uključujući sve grafikone, dostupan je na **engleskom i srpskom** i mijenja se bez ponovnog učitavanja.

![Kontrolna tabla](./screenshots/dashboard-sr.png)

### Grafikoni

| Grafikon | Gdje | Šta prikazuje |
|---|---|---|
| Površinski i linijski sa dvije ose | Kontrolna tabla | Temperatura i vlažnost vazduha u zadnjih 7 dana, prosjek svih površina |
| Prstenasti | Kontrolna tabla | Površina po kulturi, sa ukupnom vrijednošću u sredini |
| Grupisani stubići | Kontrolna tabla | Očekivani i ostvareni prinos po površini; istaknute su površine ispod plana |
| Vodoravni stubići sa linijom praga | Kontrolna tabla | Trenutna vlažnost zemljišta po površini u odnosu na prag suše |
| Vremenski prikaz sa uvećanjem | Analiza površine | Temperatura vazduha i zemljišta, vlažnost vazduha i zemljišta; serije se uključuju i isključuju |
| Mjerači | Analiza površine | Trenutna temperatura, vlažnost vazduha, vlažnost zemljišta i vjetar |
| Toplotna mapa | Analiza površine | Temperatura vazduha po satu u danu za zadnjih 14 dana |
| Površinski i linijski | Analiza površine | Intenzitet dnevne svjetlosti i brzina vjetra |

Opisi, oznake na osama, datumi i format brojeva prate izabrani jezik.

### Mogućnosti

- **Tri uloge.** Proizvođač, savjetodavac i administrator vide različite površine i radnje.
- **Kontrolna tabla.** Ključni pokazatelji, četiri grafikona i spisak površina koje traže pažnju (suvo zemljište, visoka temperatura, prinos ispod plana).
- **Analiza površine.** Izbor perioda (24 sata, 7 dana, 30 dana), vremenski prikaz sa uvećanjem i tabela sa najmanjom, prosječnom, najvećom i trenutnom vrijednošću po senzoru.
- **Upravljanje površinama.** Tabela sa sortiranjem i filterima, forme za dodavanje i izmjenu sa provjerom unosa, brisanje uz potvrdu.
- **Dodjela savjetodavca.** Administrator dodjeljuje savjetodavca svakoj površini iz tabele.
- **Dva jezika.** Engleski i srpski. Srpski rječnik se provjerava prema engleskom, pa prevod koji nedostaje obara build.

### Slike ekrana

#### Analiza površine

![Analiza površine](./screenshots/analytics-sr.png)

#### Površine, pogled administratora

![Površine](./screenshots/lands-sr.png)

#### Dodavanje površine, sa provjerom unosa

![Forma za dodavanje površine](./screenshots/form-sr.png)

#### Prijava

![Prijava](./screenshots/login-sr.png)

### Pokretanje

Potreban je Node.js 20.11 ili noviji. U folderu `web/` pokrenite `npm install`, zatim `npm start`. Aplikacija radi na `http://localhost:4200`. Testovi se pokreću sa `npm test`.

### O podacima

Angular klijent radi u potpunosti u browseru. Očitanja senzora su **simulirana**: generator sa stalnim sjemenom pravi 30 dana satnih vrijednosti po površini, sa dnevnim ciklusom temperature, kišom i navodnjavanjem u zaštićenom prostoru. Izmjene (nova površina, dodjela savjetodavca) nestaju kada se stranica ponovo učita.

Klijent još nije povezan sa Flask API-jem. Prva verzija projekta (React, Flask, MySQL i ThingSpeak) sačuvana je u folderima `api/` i `legacy-react/`.
