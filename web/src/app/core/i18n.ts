import { Injectable, computed, signal } from '@angular/core';

const EN = {
  'app.name': 'AgroMonitor',
  'app.tagline': 'Agrometeorological monitoring for crop production',
  'lang.en': 'English',
  'lang.sr': 'Srpski',

  'nav.dashboard': 'Dashboard',
  'nav.lands': 'Land plots',
  'nav.addLand': 'Add plot',
  'nav.signOut': 'Sign out',

  'role.producer': 'Producer',
  'role.advisor': 'Advisor',
  'role.admin': 'Administrator',

  'login.title': 'Sign in',
  'login.subtitle': 'Use your account, or pick a demo account. Each role sees a different part of the system.',
  'login.producer': 'Manages their own plots and follows sensor data.',
  'login.advisor': 'Follows the plots assigned by the administrator.',
  'login.admin': 'Sees every plot and assigns advisors.',
  'login.enter': 'Continue as {name}',
  'login.note': 'Sensor data in this demo is simulated.',
  'login.email': 'Email',
  'login.password': 'Password',
  'login.submit': 'Sign in',
  'login.invalid': 'Wrong email or password.',
  'login.demo': 'Demo accounts',
  'login.demoHint': 'All demo accounts use the password {password}.',
  'error.offline': 'The server cannot be reached. Check that the API is running and try again.',

  'dash.title': 'Overview',
  'dash.subtitle': 'Conditions and yield across your plots',
  'kpi.plots': 'Plots',
  'kpi.area': 'Total area',
  'kpi.airTemp': 'Avg. air temperature',
  'kpi.soilMoisture': 'Avg. soil moisture',
  'kpi.yield': 'Yield realization',
  'kpi.last24h': 'last 24 h',
  'kpi.vsExpected': 'realized vs expected',
  'chart.yield': 'Expected vs realized yield',
  'chart.yield.expected': 'Expected',
  'chart.yield.realized': 'Realized',
  'chart.crops': 'Area by crop',
  'chart.trend': 'Temperature and humidity, last 7 days',
  'chart.trend.note': 'Average across all visible plots',
  'chart.moisture': 'Soil moisture by plot',
  'chart.moisture.note': 'Current reading, with the dry threshold marked',
  'alerts.title': 'Needs attention',
  'alerts.none': 'All plots are within normal ranges.',
  'alerts.dry': 'Soil moisture is low: {value}%',
  'alerts.hot': 'High air temperature: {value} °C',
  'alerts.yield': 'Yield is {value}% below the plan',
  'threshold.dry': 'Dry threshold',

  'lands.title': 'Land plots',
  'lands.subtitle': '{count} plots',
  'lands.search': 'Search by name, place or crop',
  'lands.allTypes': 'All types',
  'lands.allCrops': 'All crops',
  'lands.empty': 'No plots match the filters.',
  'col.name': 'Plot',
  'col.owner': 'Producer',
  'col.municipality': 'Municipality',
  'col.crop': 'Crop',
  'col.type': 'Type',
  'col.area': 'Area',
  'col.expected': 'Expected',
  'col.realized': 'Realized',
  'col.realization': 'Realization',
  'col.moisture': 'Soil moisture',
  'col.airTemp': 'Air temp.',
  'col.advisor': 'Advisor',
  'col.actions': 'Actions',
  'advisor.none': 'Not assigned',
  'action.analytics': 'Analytics',
  'action.edit': 'Edit',
  'action.delete': 'Delete',
  'action.confirmDelete': 'Delete plot "{name}"?',

  'type.open': 'Open field',
  'type.protected': 'Greenhouse',

  'crop.wheat': 'Wheat',
  'crop.maize': 'Maize',
  'crop.barley': 'Barley',
  'crop.potato': 'Potato',
  'crop.sunflower': 'Sunflower',
  'crop.tobacco': 'Tobacco',
  'crop.peas': 'Peas',
  'crop.hay': 'Hay',

  'metric.airTemp': 'Air temperature',
  'metric.soilTemp': 'Soil temperature',
  'metric.airHumidity': 'Air humidity',
  'metric.soilMoisture': 'Soil moisture',
  'metric.wind': 'Wind speed',
  'metric.light': 'Daylight intensity',

  'detail.back': 'All plots',
  'detail.range': 'Period',
  'range.24': '24 hours',
  'range.168': '7 days',
  'range.720': '30 days',
  'detail.timeline': 'Sensor timeline',
  'detail.timeline.note': 'Drag the slider or scroll to zoom',
  'detail.now': 'Current conditions',
  'detail.heatmap': 'Air temperature by hour of day',
  'detail.heatmap.note': 'Last 14 days',
  'detail.lightWind': 'Daylight and wind',
  'detail.stats': 'Statistics for the period',
  'stat.min': 'Min',
  'stat.max': 'Max',
  'stat.avg': 'Average',
  'stat.last': 'Now',
  'detail.notFound': 'This plot does not exist or you do not have access to it.',

  'form.addTitle': 'Add a plot',
  'form.editTitle': 'Edit plot',
  'form.name': 'Plot name',
  'form.place': 'Place',
  'form.municipality': 'Municipality',
  'form.crop': 'Crop',
  'form.type': 'Plot type',
  'form.area': 'Area (m²)',
  'form.expected': 'Expected yield (kg)',
  'form.realized': 'Realized yield (kg)',
  'form.lat': 'Latitude',
  'form.lng': 'Longitude',
  'form.save': 'Save plot',
  'form.cancel': 'Cancel',
  'form.required': 'This field is required',
  'form.positive': 'Enter a number greater than zero',
  'form.minLength': 'Use at least 3 characters',
  'form.lat.range': 'Latitude must be between -90 and 90',
  'form.lng.range': 'Longitude must be between -180 and 180',

  'unit.ha': 'ha',
  'unit.kg': 'kg',
};

export type Key = keyof typeof EN;

// Typed against EN, so a missing or extra Serbian key fails the build.
const SR: Record<Key, string> = {
  'app.name': 'AgroMonitor',
  'app.tagline': 'Agrometeorološko praćenje biljne proizvodnje',
  'lang.en': 'English',
  'lang.sr': 'Srpski',

  'nav.dashboard': 'Kontrolna tabla',
  'nav.lands': 'Površine',
  'nav.addLand': 'Dodaj površinu',
  'nav.signOut': 'Odjavi se',

  'role.producer': 'Proizvođač',
  'role.advisor': 'Savjetodavac',
  'role.admin': 'Administrator',

  'login.title': 'Prijava',
  'login.subtitle': 'Koristite svoj nalog ili izaberite demo nalog. Svaka uloga vidi drugi dio sistema.',
  'login.producer': 'Upravlja svojim površinama i prati podatke sa senzora.',
  'login.advisor': 'Prati površine koje mu dodijeli administrator.',
  'login.admin': 'Vidi sve površine i dodjeljuje savjetodavce.',
  'login.enter': 'Nastavi kao {name}',
  'login.note': 'Podaci sa senzora u ovom demou su simulirani.',
  'login.email': 'E-pošta',
  'login.password': 'Lozinka',
  'login.submit': 'Prijavi se',
  'login.invalid': 'Pogrešna e-pošta ili lozinka.',
  'login.demo': 'Demo nalozi',
  'login.demoHint': 'Svi demo nalozi koriste lozinku {password}.',
  'error.offline': 'Server nije dostupan. Provjerite da li je API pokrenut i pokušajte ponovo.',

  'dash.title': 'Pregled',
  'dash.subtitle': 'Uslovi i prinos na vašim površinama',
  'kpi.plots': 'Površine',
  'kpi.area': 'Ukupna površina',
  'kpi.airTemp': 'Prosj. temperatura vazduha',
  'kpi.soilMoisture': 'Prosj. vlažnost zemljišta',
  'kpi.yield': 'Ostvarenje prinosa',
  'kpi.last24h': 'zadnja 24 h',
  'kpi.vsExpected': 'ostvareno u odnosu na plan',
  'chart.yield': 'Očekivani i ostvareni prinos',
  'chart.yield.expected': 'Očekivani',
  'chart.yield.realized': 'Ostvareni',
  'chart.crops': 'Površina po kulturi',
  'chart.trend': 'Temperatura i vlažnost, zadnjih 7 dana',
  'chart.trend.note': 'Prosjek svih vidljivih površina',
  'chart.moisture': 'Vlažnost zemljišta po površini',
  'chart.moisture.note': 'Trenutno očitanje, sa označenim pragom suše',
  'alerts.title': 'Traži pažnju',
  'alerts.none': 'Sve površine su u normalnim granicama.',
  'alerts.dry': 'Niska vlažnost zemljišta: {value}%',
  'alerts.hot': 'Visoka temperatura vazduha: {value} °C',
  'alerts.yield': 'Prinos je {value}% ispod plana',
  'threshold.dry': 'Prag suše',

  'lands.title': 'Površine',
  'lands.subtitle': 'Ukupno površina: {count}',
  'lands.search': 'Pretraga po nazivu, mjestu ili kulturi',
  'lands.allTypes': 'Svi tipovi',
  'lands.allCrops': 'Sve kulture',
  'lands.empty': 'Nijedna površina ne odgovara filterima.',
  'col.name': 'Površina',
  'col.owner': 'Proizvođač',
  'col.municipality': 'Opština',
  'col.crop': 'Kultura',
  'col.type': 'Tip',
  'col.area': 'Veličina',
  'col.expected': 'Očekivani',
  'col.realized': 'Ostvareni',
  'col.realization': 'Ostvarenje',
  'col.moisture': 'Vlažnost zemljišta',
  'col.airTemp': 'Temp. vazduha',
  'col.advisor': 'Savjetodavac',
  'col.actions': 'Radnje',
  'advisor.none': 'Nije dodijeljen',
  'action.analytics': 'Analiza',
  'action.edit': 'Izmijeni',
  'action.delete': 'Obriši',
  'action.confirmDelete': 'Obrisati površinu „{name}“?',

  'type.open': 'Otvoreni prostor',
  'type.protected': 'Zaštićeni prostor',

  'crop.wheat': 'Pšenica',
  'crop.maize': 'Kukuruz',
  'crop.barley': 'Ječam',
  'crop.potato': 'Krompir',
  'crop.sunflower': 'Suncokret',
  'crop.tobacco': 'Duvan',
  'crop.peas': 'Grašak',
  'crop.hay': 'Sijeno',

  'metric.airTemp': 'Temperatura vazduha',
  'metric.soilTemp': 'Temperatura zemljišta',
  'metric.airHumidity': 'Vlažnost vazduha',
  'metric.soilMoisture': 'Vlažnost zemljišta',
  'metric.wind': 'Brzina vjetra',
  'metric.light': 'Intenzitet dnevne svjetlosti',

  'detail.back': 'Sve površine',
  'detail.range': 'Period',
  'range.24': '24 sata',
  'range.168': '7 dana',
  'range.720': '30 dana',
  'detail.timeline': 'Vremenski prikaz senzora',
  'detail.timeline.note': 'Povucite klizač ili skrolujte za uvećanje',
  'detail.now': 'Trenutni uslovi',
  'detail.heatmap': 'Temperatura vazduha po satu u danu',
  'detail.heatmap.note': 'Zadnjih 14 dana',
  'detail.lightWind': 'Dnevna svjetlost i vjetar',
  'detail.stats': 'Statistika za period',
  'stat.min': 'Min',
  'stat.max': 'Maks',
  'stat.avg': 'Prosjek',
  'stat.last': 'Sada',
  'detail.notFound': 'Ova površina ne postoji ili joj nemate pristup.',

  'form.addTitle': 'Dodavanje površine',
  'form.editTitle': 'Izmjena površine',
  'form.name': 'Naziv površine',
  'form.place': 'Mjesto',
  'form.municipality': 'Opština',
  'form.crop': 'Kultura',
  'form.type': 'Tip površine',
  'form.area': 'Veličina (m²)',
  'form.expected': 'Očekivani prinos (kg)',
  'form.realized': 'Ostvareni prinos (kg)',
  'form.lat': 'Geografska širina',
  'form.lng': 'Geografska dužina',
  'form.save': 'Sačuvaj površinu',
  'form.cancel': 'Otkaži',
  'form.required': 'Ovo polje je obavezno',
  'form.positive': 'Unesite broj veći od nule',
  'form.minLength': 'Unesite najmanje 3 znaka',
  'form.lat.range': 'Širina mora biti između -90 i 90',
  'form.lng.range': 'Dužina mora biti između -180 i 180',

  'unit.ha': 'ha',
  'unit.kg': 'kg',
};

export type Lang = 'en' | 'sr';

const DICTIONARIES: Record<Lang, Record<Key, string>> = { en: EN, sr: SR };
const STORAGE_KEY = 'agromonitor.lang';

@Injectable({ providedIn: 'root' })
export class I18n {
  readonly lang = signal<Lang>(localStorage.getItem(STORAGE_KEY) === 'sr' ? 'sr' : 'en');
  readonly locale = computed(() => (this.lang() === 'sr' ? 'sr-Latn-BA' : 'en-GB'));

  /** Arrow function so components can keep a bound reference: `t = inject(I18n).t`. */
  readonly t = (key: Key, params?: Record<string, string | number>): string => {
    let text = DICTIONARIES[this.lang()][key];
    for (const [name, value] of Object.entries(params ?? {})) text = text.replace(`{${name}}`, String(value));
    return text;
  };

  use(lang: Lang): void {
    this.lang.set(lang);
    localStorage.setItem(STORAGE_KEY, lang);
    document.documentElement.lang = lang;
  }

  num(value: number, digits = 0): string {
    return new Intl.NumberFormat(this.locale(), { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(value);
  }

  date(timestamp: number, options: Intl.DateTimeFormatOptions): string {
    // Charts ask for labels before their data has loaded; there is no date to show yet.
    if (!Number.isFinite(timestamp)) return '';
    return new Intl.DateTimeFormat(this.locale(), options).format(timestamp);
  }
}
