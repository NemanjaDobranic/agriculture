# AgroMonitor

**English** · [Srpski](#srpski)

A full-stack application for monitoring agrometeorological conditions on crop production land. Producers follow sensor readings and yield for each plot, advisors follow the plots assigned to them, and an administrator oversees everything.

**Live demo:** https://nemanjadobranic.github.io/agriculture/

Built with **Angular 19, TypeScript, Apache ECharts, Flask and SQLite**. The whole interface, including every chart, is available in **English and Serbian** and switches without a reload.

![Dashboard](./screenshots/dashboard-en.png)

## How it fits together

```
Angular client  ──HTTP + bearer token──▶  Flask REST API  ──▶  SQLite
(web/)                                    (api/)               users, plots, hourly readings
                                              ▲
                                    sensor generator (api/generator.py)
```

- The client never decides what a user may see. Every request carries a signed token, and the API filters plots by role and rejects actions the role does not allow.
- A **sensor generator** on the server stands in for a real IoT feed. It produces one reading per plot per hour, with a daily temperature cycle, changing weather, rain that refills soil moisture and irrigation in greenhouses. Before readings are served the API extends each series to the current hour, so the data is always up to date without a background job.
- Dashboard averages are computed in SQL, not in the browser.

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

- **Sign in with roles.** Email and password, a signed token with an expiry, and three roles: producer, advisor and administrator.
- **Dashboard.** Key figures, four charts and a list of plots that need attention (dry soil, high temperature, yield below plan).
- **Plot analytics.** Period switch (24 hours, 7 days, 30 days), zoomable timeline and a statistics table with minimum, average, maximum and current value per sensor.
- **Plot management.** Sortable and filterable table, add and edit forms validated in the client and again by the API, delete with confirmation.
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

## API

All routes except sign-in require an `Authorization: Bearer <token>` header.

| Method and path | Role | Purpose |
|---|---|---|
| `POST /api/auth/login` | anyone | Exchange email and password for a token |
| `GET /api/lands` | any | Plots the user may see, each with its latest reading |
| `POST /api/lands` | producer | Create a plot; its sensor history starts immediately |
| `PUT /api/lands/:id` | producer, admin | Update a plot |
| `DELETE /api/lands/:id` | producer, admin | Delete a plot and its readings |
| `PUT /api/lands/:id/advisor` | admin | Assign or clear the advisor |
| `GET /api/lands/:id/readings?hours=` | any | Hourly readings, up to 30 days |
| `GET /api/overview` | any | 7-day trend and 24-hour averages across visible plots |
| `GET /api/advisors` | admin | Advisors that can be assigned |

A producer reaches only their own plots and an advisor only the assigned ones; anything else answers `404`.

## Tech stack

| Layer | Tools |
|---|---|
| Web client | Angular 19 (standalone components, signals, lazy routes, reactive forms, HTTP interceptor), TypeScript, SCSS |
| Charts | Apache ECharts 6, tree-shaken modules |
| API | Flask 3, signed tokens (`itsdangerous`), hashed passwords (`werkzeug`) |
| Database | SQLite |
| Tests | `unittest` for the API, Jasmine and Karma for the client |

## Project structure

```
api/
├── app.py           routes, authentication, validation
├── db.py            schema, demo seed, keeping readings up to date
├── generator.py     simulated sensor station
└── tests/           API and generator tests
web/src/app/
├── core/            models, API client, state, translations
├── pages/           sign in, dashboard, plots, plot analytics, plot form
└── shared/          chart directive, chart theme, language switch
```

## Getting started

Requirements: Python 3.9 or newer and Node.js 20.11 or newer.

```bash
git clone https://github.com/NemanjaDobranic/agriculture.git
```

Start the API on `http://127.0.0.1:5001`. On first start it creates `api/agromonitor.db` with the demo accounts and plots.

```bash
cd agriculture/api
```

```bash
python3 -m venv .venv
```

```bash
.venv/bin/pip install -r requirements.txt
```

```bash
.venv/bin/flask --app app run --port 5001
```

In a second terminal, start the client on `http://localhost:4200`. The dev server forwards `/api` to the Flask API.

```bash
cd agriculture/web
```

```bash
npm install
```

```bash
npm start
```

### Demo accounts

All use the password `demo1234`.

| Role | Email |
|---|---|
| Producer | `sam.rivera@example.com` |
| Producer | `jordan.lee@example.com` |
| Advisor | `taylor.kim@example.com` |
| Advisor | `casey.novak@example.com` |
| Administrator | `alex.morgan@example.com` |

### Configuration

| Variable | Purpose |
|---|---|
| `SECRET_KEY` | Signs the tokens. Without it a new key is created on every start, which signs everyone out on restart. |
| `AGRO_DB` | Path to the SQLite file. Defaults to `api/agromonitor.db`. |

### Tests

API, from `api/`:

```bash
.venv/bin/python -m unittest discover -s tests
```

Client, from `web/`:

```bash
npm test
```

## About the data and the live demo

Sensor readings are **simulated** by the server generator; no physical sensors are connected.

The live demo is a static site, so it cannot run Flask. It is built with `ng build --configuration production,demo`, which swaps the HTTP client for an in-browser stand-in with the same demo accounts and plots. Changes made there reset when the page reloads. Run the project locally to use the real API and database.

---

## Srpski

[English](#agromonitor) · **Srpski**

Full-stack aplikacija za praćenje agrometeoroloških uslova na površinama pod biljnom proizvodnjom. Proizvođač prati očitanja senzora i prinos za svaku površinu, savjetodavac prati površine koje su mu dodijeljene, a administrator vidi sve.

**Demo:** https://nemanjadobranic.github.io/agriculture/

Urađeno u tehnologijama **Angular 19, TypeScript, Apache ECharts, Flask i SQLite**. Cijeli interfejs, uključujući sve grafikone, dostupan je na **engleskom i srpskom** i mijenja se bez ponovnog učitavanja.

![Kontrolna tabla](./screenshots/dashboard-sr.png)

### Kako je povezano

- Angular klijent (`web/`) šalje HTTP zahtjeve sa potpisanim tokenom ka Flask REST API-ju (`api/`), koji podatke čuva u SQLite bazi.
- Klijent ne odlučuje šta korisnik smije da vidi. API filtrira površine po ulozi i odbija radnje koje uloga ne dozvoljava.
- **Generator senzora** na serveru zamjenjuje pravi IoT izvor. Pravi jedno očitanje po površini na sat, sa dnevnim ciklusom temperature, promjenom vremena, kišom koja puni vlažnost zemljišta i navodnjavanjem u zaštićenom prostoru. Prije slanja očitanja API dopuni svaku seriju do tekućeg sata, pa su podaci uvijek svježi bez pozadinskog posla.
- Prosjeci za kontrolnu tablu računaju se u SQL-u, ne u browseru.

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

- **Prijava sa ulogama.** E-pošta i lozinka, potpisan token sa rokom važenja i tri uloge: proizvođač, savjetodavac i administrator.
- **Kontrolna tabla.** Ključni pokazatelji, četiri grafikona i spisak površina koje traže pažnju (suvo zemljište, visoka temperatura, prinos ispod plana).
- **Analiza površine.** Izbor perioda (24 sata, 7 dana, 30 dana), vremenski prikaz sa uvećanjem i tabela sa najmanjom, prosječnom, najvećom i trenutnom vrijednošću po senzoru.
- **Upravljanje površinama.** Tabela sa sortiranjem i filterima, forme za dodavanje i izmjenu koje provjeravaju i klijent i API, brisanje uz potvrdu.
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

Potrebni su Python 3.9 ili noviji i Node.js 20.11 ili noviji.

1. U folderu `api/` napravite okruženje (`python3 -m venv .venv`), instalirajte pakete (`.venv/bin/pip install -r requirements.txt`) i pokrenite API: `.venv/bin/flask --app app run --port 5001`. Pri prvom pokretanju nastaje baza sa demo nalozima i površinama.
2. U folderu `web/` pokrenite `npm install`, zatim `npm start`. Aplikacija radi na `http://localhost:4200` i prosljeđuje `/api` ka Flask API-ju.

Demo nalozi su navedeni u engleskom dijelu; svi koriste lozinku `demo1234`. Testovi: `.venv/bin/python -m unittest discover -s tests` u `api/` i `npm test` u `web/`.

### O podacima i demo sajtu

Očitanja senzora su **simulirana** generatorom na serveru; fizički senzori nisu povezani.

Demo sajt je statičan, pa ne može da pokrene Flask. Pravi se sa `ng build --configuration production,demo`, što HTTP klijent zamjenjuje zamjenom u browseru sa istim demo nalozima i površinama. Izmjene tamo nestaju kada se stranica ponovo učita. Za pravi API i bazu pokrenite projekat lokalno.
