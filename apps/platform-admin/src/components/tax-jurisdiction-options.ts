/** ISO country and subdivision option used by tax forms. */
export interface JurisdictionOption {
  code: string;
  name: string;
}

/** Search-ready label and jurisdiction code for selector controls. */
export interface SearchableJurisdictionOption {
  value: string;
  label: string;
  keywords: readonly string[];
}

const COUNTRY_CODES = `
AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ
CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO
FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE
JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO
MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW
PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM
TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW
`;

const countryNames = new Intl.DisplayNames(["en"], { type: "region" });
const countries: readonly JurisdictionOption[] = COUNTRY_CODES.trim()
  .split(/\s+/)
  .map((code) => ({ code, name: countryNames.of(code) ?? code }))
  .sort((left, right) => left.name.localeCompare(right.name));

function createOptions(entries: string): readonly JurisdictionOption[] {
  return entries
    .trim()
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((entry) => {
      const separator = entry.indexOf("|");
      return { code: entry.slice(0, separator), name: entry.slice(separator + 1) };
    });
}

const statesByCountry: Readonly<Record<string, readonly JurisdictionOption[]>> = {
  IN: createOptions(`
    AN|Andaman and Nicobar Islands
    AP|Andhra Pradesh
    AR|Arunachal Pradesh
    AS|Assam
    BR|Bihar
    CH|Chandigarh
    CG|Chhattisgarh
    DN|Dadra and Nagar Haveli and Daman and Diu
    DL|Delhi
    GA|Goa
    GJ|Gujarat
    HR|Haryana
    HP|Himachal Pradesh
    JK|Jammu and Kashmir
    JH|Jharkhand
    KA|Karnataka
    KL|Kerala
    LA|Ladakh
    LD|Lakshadweep
    MP|Madhya Pradesh
    MH|Maharashtra
    MN|Manipur
    ML|Meghalaya
    MZ|Mizoram
    NL|Nagaland
    OD|Odisha
    PB|Punjab
    PY|Puducherry
    RJ|Rajasthan
    SK|Sikkim
    TN|Tamil Nadu
    TS|Telangana
    TR|Tripura
    UP|Uttar Pradesh
    UK|Uttarakhand
    WB|West Bengal
  `),
  US: createOptions(`
    AL|Alabama
    AK|Alaska
    AZ|Arizona
    AR|Arkansas
    CA|California
    CO|Colorado
    CT|Connecticut
    DE|Delaware
    DC|District of Columbia
    FL|Florida
    GA|Georgia
    HI|Hawaii
    ID|Idaho
    IL|Illinois
    IN|Indiana
    IA|Iowa
    KS|Kansas
    KY|Kentucky
    LA|Louisiana
    ME|Maine
    MD|Maryland
    MA|Massachusetts
    MI|Michigan
    MN|Minnesota
    MS|Mississippi
    MO|Missouri
    MT|Montana
    NE|Nebraska
    NV|Nevada
    NH|New Hampshire
    NJ|New Jersey
    NM|New Mexico
    NY|New York
    NC|North Carolina
    ND|North Dakota
    OH|Ohio
    OK|Oklahoma
    OR|Oregon
    PA|Pennsylvania
    RI|Rhode Island
    SC|South Carolina
    SD|South Dakota
    TN|Tennessee
    TX|Texas
    UT|Utah
    VT|Vermont
    VA|Virginia
    WA|Washington
    WV|West Virginia
    WI|Wisconsin
    WY|Wyoming
  `),
  CA: createOptions(`
    AB|Alberta
    BC|British Columbia
    MB|Manitoba
    NB|New Brunswick
    NL|Newfoundland and Labrador
    NS|Nova Scotia
    NT|Northwest Territories
    NU|Nunavut
    ON|Ontario
    PE|Prince Edward Island
    QC|Quebec
    SK|Saskatchewan
    YT|Yukon
  `),
  AU: createOptions(`
    ACT|Australian Capital Territory
    NSW|New South Wales
    NT|Northern Territory
    QLD|Queensland
    SA|South Australia
    TAS|Tasmania
    VIC|Victoria
    WA|Western Australia
  `),
  AE: createOptions(`
    AZ|Abu Dhabi
    AJ|Ajman
    FU|Fujairah
    DU|Dubai
    RK|Ras Al Khaimah
    SH|Sharjah
    UQ|Umm Al Quwain
  `),
  GB: createOptions(`
    EN|England
    NIR|Northern Ireland
    SCT|Scotland
    WLS|Wales
  `),
};

/** Returns the supported ISO-3166 country options in display-name order. */
export function getCountryOptions(): JurisdictionOption[] {
  return countries.map((country) => ({ ...country }));
}

/** Returns state, province, or region options for a two-letter country code. */
export function getStateOptionsForCountry(countryCode: string): JurisdictionOption[] {
  return (statesByCountry[countryCode.trim().toUpperCase()] ?? []).map((state) => ({ ...state }));
}

/** Formats a country name with its ISO-2 code for display and search. */
export function formatCountryOption(country: JurisdictionOption): string {
  return `${country.name} (${country.code})`;
}

/** Formats a subdivision name with its region code for display and search. */
export function formatStateOption(state: JurisdictionOption): string {
  return `${state.name} (${state.code})`;
}

/** Returns searchable country options with ISO-2 payload values. */
export function getCountrySearchOptions(): SearchableJurisdictionOption[] {
  return countries.map((country) => ({
    value: country.code,
    label: formatCountryOption(country),
    keywords: [country.name, country.code],
  }));
}

/** Returns searchable region options with subdivision-code payload values. */
export function getStateSearchOptionsForCountry(countryCode: string): SearchableJurisdictionOption[] {
  return getStateOptionsForCountry(countryCode).map((state) => ({
    value: state.code,
    label: formatStateOption(state),
    keywords: [state.name, state.code],
  }));
}
