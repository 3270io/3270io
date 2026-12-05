/**
 * An in-browser model of 3270Web's pet store sample application
 * (`3270Web sampleapp --app petstore`, internal/sampleapps/petstore*.go):
 * the same screens, field positions, messages and data, on a Model 2 (24×80)
 * terminal.
 *
 * It covers the path a first visit takes — sign on, the main menu, the stock
 * catalogue and an item, customer enquiry and an account. The rest of the
 * application (orders, invoices, payments, reports, the back office) answers
 * with a message saying it is in the full sample, rather than pretending.
 *
 * Positions follow the data stream, not the eye: every field begins with an
 * attribute byte that occupies a cell, so a field defined at column 19 shows
 * its text from column 20. A FillString recorded here therefore addresses the
 * first character of the field (1-based Row and Column), which is what lets
 * 3270Connect replay the recording against the real application.
 */

export const ROWS = 24
export const COLS = 80

export type Color = "blue" | "red" | "pink" | "green" | "turquoise" | "yellow" | "white"
export type Aid = "enter" | "clear" | `pf${number}`
export type Page = "signon" | "menu" | "custList" | "custDetail" | "stockList" | "stockDetail" | "closed"

/** One field as the application defines it: the attribute byte at `col`, the
 *  text from `col + 1`. An input field's `width` runs to its terminator. */
interface Field {
  row: number
  col: number
  text?: string
  color?: Color
  input?: { name: string; width: number; hidden?: boolean; numeric?: boolean; underscore?: boolean }
}

/** An input field as the screen shows it: `col` is its first display cell. */
export interface InputField {
  name: string
  row: number
  col: number
  width: number
  hidden: boolean
  numeric: boolean
  /** Drawn underscored, as the host's highlighting attribute asks. */
  underscore: boolean
  value: string
}

export type Values = Record<string, string>

/* --------------------------------------------------------------------------
   Data: the seed the real sample starts every connection with. Dates are
   relative to today, as there.
   -------------------------------------------------------------------------- */

const day = (offset: number) => {
  const d = new Date()
  d.setDate(d.getDate() - offset)
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export interface Customer {
  id: string
  name: string
  town: string
  postcode: string
  phone: string
  email: string
  tier: string
  status: string
  since: string
  notes: string
  balance: number // pence
  orders: number
  invoices: number
}

export interface StockItem {
  sku: string
  desc: string
  category: string
  qty: number
  reorder: number
  price: number // pence
  cost: number
  supplier: string
  bin: string
  lastIn: string
}

// name, town, postcode, phone, email, tier, status, days since opened, notes,
// then what the seeded trading leaves on the account: balance, orders, invoices.
const CUSTOMERS: [string, string, string, string, string, string, string, number, string, number, number, number][] = [
  ["ARMITAGE, R", "HARROGATE", "HG1 4AP", "01423 550118", "R.ARMITAGE@EXAMPLE.TEST", "GOLD", "ACTIVE", 1420, "BREEDER - TRADE PRICING AGREED", 0, 1, 1],
  ["BAINBRIDGE, T", "LEEDS", "LS2 7HG", "0113 496 2210", "T.BAIN@EXAMPLE.TEST", "SILVER", "ACTIVE", 980, "", 0, 1, 1],
  ["CHOWDHURY, A", "BRADFORD", "BD1 2NE", "01274 330541", "A.CHOW@EXAMPLE.TEST", "BRONZE", "ACTIVE", 210, "PREFERS SATURDAY COLLECTION", 0, 1, 0],
  ["DALGLEISH, M", "YORK", "YO1 9QL", "01904 771203", "M.DALG@EXAMPLE.TEST", "GOLD", "ACTIVE", 2110, "AQUATICS SPECIALIST - KOI", 0, 1, 1],
  ["EDWARDS, P", "WAKEFIELD", "WF1 3RD", "01924 880417", "P.EDWARDS@EXAMPLE.TEST", "BRONZE", "HOLD", 640, "ACCOUNT ON HOLD - CREDIT REVIEW", 0, 0, 0],
  ["FAIRHURST, L", "SHEFFIELD", "S1 4BT", "0114 271 9930", "L.FAIR@EXAMPLE.TEST", "SILVER", "ACTIVE", 1180, "", 0, 1, 0],
  ["GHOSH, S", "HUDDERSFIELD", "HD1 6PW", "01484 220716", "S.GHOSH@EXAMPLE.TEST", "SILVER", "ACTIVE", 770, "VET PRACTICE - MONTHLY ACCOUNT", 0, 1, 1],
  ["HOLROYD, K", "HALIFAX", "HX1 1UE", "01422 361904", "K.HOLROYD@EXAMPLE.TEST", "BRONZE", "ACTIVE", 95, "", 0, 0, 0],
  ["IRELAND, D", "DONCASTER", "DN1 3AA", "01302 449108", "D.IRELAND@EXAMPLE.TEST", "BRONZE", "ACTIVE", 330, "", 0, 0, 0],
  ["JEFFRIES, N", "HULL", "HU1 2PG", "01482 615370", "N.JEFF@EXAMPLE.TEST", "GOLD", "ACTIVE", 1760, "KENNELS - BULK FEED ORDERS", 67416, 1, 1],
  ["KOWALSKI, W", "SKIPTON", "BD23 1DT", "01756 700254", "W.KOW@EXAMPLE.TEST", "SILVER", "ACTIVE", 520, "", 0, 1, 0],
  ["LAMBERT, C", "RIPON", "HG4 1BZ", "01765 318825", "C.LAMBERT@EXAMPLE.TEST", "BRONZE", "ACTIVE", 150, "", 0, 0, 0],
  ["MORRISON, E", "OTLEY", "LS21 3HB", "01943 552901", "E.MORR@EXAMPLE.TEST", "SILVER", "ACTIVE", 880, "REPTILE LICENCE ON FILE", 22439, 1, 1],
  ["NAYLOR, G", "KEIGHLEY", "BD21 4AA", "01535 240733", "G.NAYLOR@EXAMPLE.TEST", "BRONZE", "CLOSED", 2400, "CLOSED AT CUSTOMER REQUEST", 0, 0, 0],
  ["O'DONNELL, F", "SELBY", "YO8 4PT", "01757 903216", "F.ODON@EXAMPLE.TEST", "BRONZE", "ACTIVE", 270, "", 0, 0, 0],
  ["PATEL, H", "ROTHERHAM", "S60 1AA", "01709 812445", "H.PATEL@EXAMPLE.TEST", "GOLD", "ACTIVE", 1330, "GROOMING SALON - TRADE", 0, 1, 1],
  ["QUINN, B", "BARNSLEY", "S70 2DR", "01226 774160", "B.QUINN@EXAMPLE.TEST", "BRONZE", "ACTIVE", 410, "", 0, 0, 0],
  ["RASHID, Y", "DEWSBURY", "WF13 1LU", "01924 337082", "Y.RASHID@EXAMPLE.TEST", "SILVER", "ACTIVE", 690, "", 0, 1, 0],
  ["SUTCLIFFE, A", "PONTEFRACT", "WF8 1PN", "01977 620519", "A.SUTC@EXAMPLE.TEST", "BRONZE", "ACTIVE", 120, "", 0, 0, 0],
  ["THWAITE, J", "SCARBOROUGH", "YO11 1JX", "01723 448277", "J.THWAITE@EXAMPLE.TEST", "SILVER", "ACTIVE", 1050, "SEASONAL - AQUARIUM STOCK", 34197, 1, 1],
  ["UNWIN, R", "WHITBY", "YO21 3PU", "01947 550136", "R.UNWIN@EXAMPLE.TEST", "BRONZE", "ACTIVE", 305, "", 0, 0, 0],
  ["VARLEY, S", "ILKLEY", "LS29 8HA", "01943 601788", "S.VARLEY@EXAMPLE.TEST", "GOLD", "ACTIVE", 1990, "RESCUE CHARITY - VAT EXEMPT REVIEW", 50874, 1, 1],
  ["WHITTAKER, D", "MALTON", "YO17 7LX", "01653 227094", "D.WHIT@EXAMPLE.TEST", "BRONZE", "ACTIVE", 60, "NEW ACCOUNT", 0, 0, 0],
  ["YEADON, M", "THIRSK", "YO7 1QS", "01845 336810", "M.YEADON@EXAMPLE.TEST", "SILVER", "ACTIVE", 860, "", 0, 0, 0],
]

// sku, description, category, supplier, bin, qty, reorder, price, cost, days since goods in
const STOCK: [string, string, string, string, string, number, number, number, number, number][] = [
  ["LIV-0001", "LABRADOR PUPPY (KC REG)", "LIVE", "MOORSIDE KENNELS", "A-01", 3, 2, 95000, 62000, 6],
  ["LIV-0002", "PERSIAN KITTEN", "LIVE", "DALESIDE CATTERY", "A-02", 4, 2, 78000, 51000, 9],
  ["LIV-0003", "BUDGERIGAR (ASSORTED)", "LIVE", "AVIARY SUPPLIES LTD", "A-03", 18, 8, 3500, 1900, 3],
  ["LIV-0004", "COCKATIEL", "LIVE", "AVIARY SUPPLIES LTD", "A-03", 6, 4, 12500, 7400, 3],
  ["LIV-0005", "GOLDFISH (COMMON)", "LIVE", "NORTHERN AQUATICS", "B-01", 140, 60, 350, 140, 1],
  ["LIV-0006", "KOI CARP 15CM", "LIVE", "NORTHERN AQUATICS", "B-02", 12, 10, 8500, 5200, 4],
  ["LIV-0007", "SYRIAN HAMSTER", "LIVE", "SMALLPET DIRECT", "A-05", 9, 6, 1800, 850, 2],
  ["LIV-0008", "GUINEA PIG (PAIR)", "LIVE", "SMALLPET DIRECT", "A-06", 5, 4, 5500, 3100, 5],
  ["LIV-0009", "NETHERLAND DWARF RABBIT", "LIVE", "SMALLPET DIRECT", "A-07", 2, 4, 4800, 2700, 12],
  ["LIV-0010", "BEARDED DRAGON JUVENILE", "LIVE", "EXOTIC HERP CO", "C-01", 3, 2, 16500, 9800, 8],
  ["LIV-0011", "CORN SNAKE", "LIVE", "EXOTIC HERP CO", "C-02", 1, 2, 14000, 8200, 15],
  ["LIV-0012", "AFRICAN GREY PARROT", "LIVE", "AVIARY SUPPLIES LTD", "A-04", 1, 1, 140000, 95000, 21],
  ["FOD-0001", "COMPLETE DOG FOOD 12KG", "FOOD", "PENNINE PETFOODS", "D-01", 64, 24, 3450, 2100, 2],
  ["FOD-0002", "SENIOR DOG FOOD 12KG", "FOOD", "PENNINE PETFOODS", "D-02", 31, 20, 3695, 2250, 2],
  ["FOD-0003", "CAT FOOD PREMIUM 4KG", "FOOD", "PENNINE PETFOODS", "D-03", 88, 30, 1899, 1120, 1],
  ["FOD-0004", "KITTEN MILK REPLACER 250G", "FOOD", "PENNINE PETFOODS", "D-04", 14, 12, 899, 470, 7],
  ["FOD-0005", "WILD BIRD SEED 5KG", "FOOD", "GRANGE MILLS", "D-05", 120, 40, 1250, 640, 1],
  ["FOD-0006", "TROPICAL FISH FLAKES 250G", "FOOD", "NORTHERN AQUATICS", "B-04", 47, 20, 799, 380, 4],
  ["FOD-0007", "MEADOW HAY BALE 10KG", "FOOD", "GRANGE MILLS", "D-06", 22, 25, 1150, 590, 3],
  ["FOD-0008", "RABBIT NUGGETS 3KG", "FOOD", "GRANGE MILLS", "D-07", 38, 18, 1075, 540, 3],
  ["ACC-0001", "LEATHER DOG LEAD 1.2M", "ACCS", "HARDWEAR PET KIT", "E-01", 42, 15, 1650, 780, 5],
  ["ACC-0002", "PADDED DOG HARNESS L", "ACCS", "HARDWEAR PET KIT", "E-02", 17, 10, 2450, 1180, 5],
  ["ACC-0003", "CAT LITTER TRAY HOODED", "ACCS", "HARDWEAR PET KIT", "E-03", 26, 12, 2199, 990, 6],
  ["ACC-0004", "BIRD CAGE LARGE FLIGHT", "ACCS", "AVIARY SUPPLIES LTD", "E-04", 4, 3, 12900, 7600, 11],
  ["ACC-0005", "AQUARIUM 60L WITH LID", "ACCS", "NORTHERN AQUATICS", "B-05", 7, 5, 8999, 5300, 9],
  ["ACC-0006", "AQUARIUM FILTER 400LPH", "ACCS", "NORTHERN AQUATICS", "B-06", 19, 10, 2799, 1450, 4],
  ["ACC-0007", "HAMSTER EXERCISE WHEEL", "ACCS", "SMALLPET DIRECT", "E-05", 33, 15, 899, 390, 3],
  ["ACC-0008", "GROOMING KIT 7 PIECE", "ACCS", "HARDWEAR PET KIT", "E-06", 11, 8, 3250, 1690, 8],
  ["ACC-0009", "ORTHOPAEDIC DOG BED L", "ACCS", "HARDWEAR PET KIT", "E-07", 6, 6, 5495, 2950, 10],
  ["ACC-0010", "VIVARIUM 90CM WOODEN", "ACCS", "EXOTIC HERP CO", "C-04", 2, 2, 18500, 11200, 14],
  ["MED-0001", "FLEA SPOT-ON DOG 4 PACK", "MEDS", "VETLINE WHOLESALE", "F-01", 54, 20, 2295, 1140, 2],
  ["MED-0002", "FLEA SPOT-ON CAT 4 PACK", "MEDS", "VETLINE WHOLESALE", "F-02", 49, 20, 2095, 1030, 2],
  ["MED-0003", "WORMING TABLETS 6 PACK", "MEDS", "VETLINE WHOLESALE", "F-03", 37, 15, 1799, 860, 6],
  ["MED-0004", "EAR CLEANER 100ML", "MEDS", "VETLINE WHOLESALE", "F-04", 12, 12, 949, 440, 7],
  ["MED-0005", "REPTILE VITAMIN DUST 50G", "MEDS", "EXOTIC HERP CO", "C-05", 8, 10, 1199, 560, 13],
  ["MED-0006", "AQUARIUM WATER CONDITIONER", "MEDS", "NORTHERN AQUATICS", "B-07", 25, 12, 1099, 480, 4],
]

const USERS: Record<string, { role: string; locked?: boolean }> = {
  ADMIN: { role: "ADMIN" },
  PETMGR: { role: "MANAGER" },
  PETOP1: { role: "CLERK" },
  PETOP2: { role: "CLERK" },
  PETSTK: { role: "CLERK" },
  PETBAT: { role: "BATCH" },
  PETTMP: { role: "CLERK", locked: true },
}

const STORE = { no: "0042", name: "PAWS AND CLAWS PET STORE", region: "NORTH", open: "08:30", close: "18:00", currency: "GBP" }

/* --------------------------------------------------------------------------
   Session state
   -------------------------------------------------------------------------- */

export interface AppState {
  page: Page
  user: string
  role: string
  msg: string
  msgErr: boolean
  /** What the operator last typed on this screen, shown back after a refusal. */
  pending: Values
  custTop: number
  stockTop: number
  cust: number | null
  item: number | null
  customers: Customer[]
  stock: StockItem[]
}

const freshCustomers = (): Customer[] =>
  CUSTOMERS.map(([name, town, postcode, phone, email, tier, status, since, notes, balance, orders, invoices], i) => ({
    id: `C${String(i + 1).padStart(4, "0")}`,
    name, town, postcode, phone, email, tier, status, notes, balance, orders, invoices,
    since: day(since),
  }))

const freshStock = (): StockItem[] =>
  STOCK.map(([sku, desc, category, supplier, bin, qty, reorder, price, cost, lastIn]) => ({
    sku, desc, category, supplier, bin, qty, reorder, price, cost, lastIn: day(lastIn),
  }))

/** A new connection: its own copy of the store, on the sign-on screen. */
export function connect(): AppState {
  return {
    page: "signon",
    user: "",
    role: "",
    msg: "Sign on to continue. ADMIN / ADMIN gives full back office access.",
    msgErr: false,
    pending: {},
    custTop: 0,
    stockTop: 0,
    cust: null,
    item: null,
    customers: freshCustomers(),
    stock: freshStock(),
  }
}

export const INITIAL = connect()
export const CLOSED: AppState = { ...INITIAL, page: "closed", msg: "" }

/* --------------------------------------------------------------------------
   Screens
   -------------------------------------------------------------------------- */

interface ScreenDef {
  id: string
  title: string
  keys: string
  parent: Page
}

const SCREENS: Record<Exclude<Page, "signon" | "closed">, ScreenDef> = {
  menu: { id: "PET100", title: "MAIN MENU", keys: "PF1=Help PF3=Sign off PF9=Screen size PF13=Terminal info", parent: "signon" },
  custList: { id: "PET200", title: "CUSTOMER ENQUIRY", keys: "PF1=Help PF3=Menu PF5=Add PF7=Back PF8=Forward PF12=Menu", parent: "menu" },
  custDetail: { id: "PET210", title: "CUSTOMER MAINTENANCE", keys: "PF1=Help PF3=Cancel PF5=Save PF6=Invoices PF10=Prev PF11=Next PF12=Menu", parent: "custList" },
  stockList: { id: "PET300", title: "STOCK CATALOGUE", keys: "PF1=Help PF3=Menu PF6=Reorder report PF7=Back PF8=Forward PF12=Menu", parent: "menu" },
  stockDetail: { id: "PET310", title: "STOCK ITEM AND ADJUSTMENT", keys: "PF1=Help PF3=Cancel PF5=Apply PF10=Prev PF11=Next PF12=Menu", parent: "stockList" },
}

export const screenId = (page: Page) => (page === "signon" ? "PET010" : page === "closed" ? "" : SCREENS[page].id)

const MENU: [number, string, string, Page | null][] = [
  [1, "CUSTOMER ENQUIRY AND MAINTENANCE", "CUST", "custList"],
  [2, "STOCK CATALOGUE AND ENQUIRY", "STOCK", "stockList"],
  [3, "ORDER ENTRY - COUNTER SALES", "POS", null],
  [4, "ORDER ENQUIRY", "ORDER", null],
  [5, "INVOICE ENQUIRY", "INV", null],
  [6, "PAYMENT ENTRY", "PAY", null],
  [7, "BACK OFFICE AND ADMINISTRATION", "ADMIN", null],
  [8, "REPORTS", "RPT", null],
  [9, "TERMINAL AND MODEL INFORMATION", "INFO", null],
  [10, "HELP AND COMMAND REFERENCE", "HELP", null],
]

// Layout: banner on the top three rows, message, command line, keys and
// status on the bottom five, whatever lies between belongs to the screen.
const BODY_TOP = 3
const BODY_BOTTOM = ROWS - 6
const LIST_ROWS = BODY_BOTTOM - BODY_TOP + 1 - 3
const SEP_ROW = ROWS - 5
const MSG_ROW = ROWS - 4
const CMD_ROW = ROWS - 3
const KEY_ROW = ROWS - 2
const INFO_ROW = ROWS - 1
const STATUS_LINE = "MODEL 2 (24x80)  BUFFER DEFAULT 24x80  IBM-3279-2-E  Type HELP for commands"
const RULE = "-".repeat(COLS - 2)

const trunc = (text: string, width: number) => (width <= 0 ? "" : text.slice(0, width))
const padEnd = (text: string, width: number) => trunc(text, width).padEnd(width)
const padStart = (text: string, width: number) => trunc(text, width).padStart(width)

export function money(pence: number): string {
  const sign = pence < 0 ? "-" : ""
  const abs = Math.abs(pence)
  const whole = String(Math.floor(abs / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ",")
  return `${sign}${whole}.${String(abs % 100).padStart(2, "0")}`
}

const right = (row: number, text: string, color: Color): Field => {
  text = trunc(text, COLS - 2)
  return { row, col: Math.max(0, COLS - 1 - text.length), text, color }
}

const input = (row: number, col: number, width: number, name: string, text: string, numeric = false): Field[] => [
  { row, col, text: trunc(text, width), input: { name, width, numeric, underscore: true } },
  { row, col: col + width + 1 },
]

const select = (row: number, name: string, text: string): Field[] => [
  { row, col: 0, text: trunc(text, 1), input: { name, width: 1 } },
  { row, col: 2 },
]

const value = (s: AppState, name: string, stored: string) => s.pending[name] ?? stored

const categoryColor = (category: string): Color | undefined =>
  ({ LIVE: "green", FOOD: "turquoise", ACCS: "white", MEDS: "pink" })[category] as Color | undefined
const statusColor = (status: string): Color => (status === "HOLD" ? "yellow" : status === "CLOSED" ? "red" : "green")
const tierColor = (tier: string): Color => (tier === "GOLD" ? "yellow" : tier === "SILVER" ? "white" : "turquoise")

interface Column { attr: number; head: string; width: number; right?: boolean }

const headings = (row: number, columns: Column[]): Field[] =>
  columns.map((c) => ({ row, col: c.attr, text: padEnd(c.head, c.width), color: "white" as Color }))

const cell = (row: number, c: Column, text: string, color?: Color): Field => ({
  row, col: c.attr, color, text: c.right ? padStart(text, c.width) : padEnd(text, c.width),
})

function listFooter(count: number, top: number, noun: string): Field {
  const last = Math.min(top + LIST_ROWS, count)
  const text = count > 0 ? `Showing ${top + 1} to ${last} of ${count} ${noun}. PF7 back, PF8 forward.` : `No ${noun} to display.`
  return { row: BODY_BOTTOM, col: 0, color: "turquoise", text: trunc(text, COLS - 2) }
}

function signonScreen(s: AppState): [Field[], number, number] {
  const title = "PAWS AND CLAWS PET STORE"
  const subtitle = "RETAIL AND BACK OFFICE SYSTEM"
  const userRow = 10
  return [
    [
      { row: 0, col: 0, color: "blue", text: "PET010" },
      right(0, day(0), "blue"),
      { row: 2, col: Math.floor((COLS - title.length) / 2) - 1, color: "white", text: title },
      { row: 3, col: Math.floor((COLS - subtitle.length) / 2) - 1, color: "turquoise", text: subtitle },
      { row: 5, col: 0, color: "blue", text: RULE },
      { row: 7, col: 0, text: "Store . . . . . :" },
      { row: 7, col: 19, color: "turquoise", text: `${STORE.no}  ${STORE.name}` },
      { row: 8, col: 0, text: "Region  . . . . :" },
      { row: 8, col: 19, color: "turquoise", text: `${STORE.region}   OPEN ${STORE.open} TO ${STORE.close}` },
      { row: userRow, col: 0, text: "User id . . . . :" },
      { row: userRow, col: 19, text: trunc(value(s, "user", ""), 8), input: { name: "user", width: 8, underscore: true } },
      { row: userRow, col: 28 },
      { row: userRow + 1, col: 0, text: "Password  . . . :" },
      { row: userRow + 1, col: 19, input: { name: "pass", width: 8, hidden: true } },
      { row: userRow + 1, col: 28 },
      { row: userRow + 3, col: 0, color: "green", text: "Sign on as ADMIN / ADMIN for the back office, or any user id for the counter." },
      { row: userRow + 4, col: 0, color: "green", text: "Every screen has a command line. HELP lists the commands once you are in." },
      { row: ROWS - 4, col: 0, color: s.msgErr ? "red" : "green", text: trunc(s.msg, COLS - 2) },
      { row: ROWS - 2, col: 0, color: "turquoise", text: "Enter=Sign on   PF3=Disconnect" },
      { row: ROWS - 1, col: 0, color: "yellow", text: trunc(STATUS_LINE, COLS - 2) },
    ],
    userRow,
    20,
  ]
}

function menuBody(s: AppState): [Field[], number, number] {
  const fields: Field[] = [{ row: BODY_TOP, col: 0, text: "Select an option, or type its command on the command line." }]
  MENU.forEach(([option, label, command], i) => {
    const row = BODY_TOP + 2 + i
    fields.push(
      { row, col: 1, color: "white", text: String(option).padStart(2) },
      { row, col: 5, text: padEnd(label, 44) },
      { row, col: 51, color: "turquoise", text: command },
    )
  })
  const optRow = BODY_TOP + 2 + MENU.length + 1
  fields.push({ row: optRow, col: 0, text: "Option  ===>" }, ...input(optRow, 13, 3, "opt", value(s, "opt", ""), true))
  return [fields, -1, -1]
}

const CUST_COLUMNS: Column[] = [
  { attr: 0, head: "A", width: 1 },
  { attr: 3, head: "ACCT", width: 5 },
  { attr: 10, head: "NAME", width: 18 },
  { attr: 30, head: "TOWN", width: 14 },
  { attr: 46, head: "TIER", width: 6 },
  { attr: 54, head: "STATUS", width: 6 },
  { attr: 62, head: "BALANCE", width: 11, right: true },
]

function custListBody(s: AppState): [Field[], number, number] {
  const top = BODY_TOP
  const fields: Field[] = [
    { row: top, col: 0, text: "Position to" },
    { row: top, col: 35, color: "yellow", text: "S=Open  D=Close account  I=Invoices" },
    ...input(top, 12, 20, "custfind", value(s, "custfind", "")),
    ...headings(top + 1, CUST_COLUMNS),
  ]
  for (let i = 0; i < LIST_ROWS && s.custTop + i < s.customers.length; i++) {
    const c = s.customers[s.custTop + i]
    const row = top + 2 + i
    const name = `sel${i}`
    fields.push(
      ...select(row, name, value(s, name, "")),
      cell(row, CUST_COLUMNS[1], c.id, statusColor(c.status)),
      cell(row, CUST_COLUMNS[2], c.name),
      cell(row, CUST_COLUMNS[3], c.town),
      cell(row, CUST_COLUMNS[4], c.tier, tierColor(c.tier)),
      cell(row, CUST_COLUMNS[5], c.status, statusColor(c.status)),
      cell(row, CUST_COLUMNS[6], money(c.balance), c.balance > 0 ? "red" : undefined),
    )
  }
  fields.push(listFooter(s.customers.length, s.custTop, "accounts"))
  return [fields, top, 13]
}

function custDetailBody(s: AppState): [Field[], number, number] {
  const c = s.customers[s.cust!]
  const top = BODY_TOP
  const fields: Field[] = [
    { row: top, col: 0, text: "Account . . . . :" },
    { row: top, col: 19, color: "white", text: c.id },
    { row: top, col: 30, text: "Opened" },
    { row: top, col: 38, color: "turquoise", text: c.since },
  ]
  const rows: [string, string, string, number][] = [
    ["Name  . . . . . :", "cname", c.name, 30],
    ["Town  . . . . . :", "ctown", c.town, 20],
    ["Postcode  . . . :", "cpost", c.postcode, 10],
    ["Telephone . . . :", "cphone", c.phone, 16],
    ["Email . . . . . :", "cmail", c.email, 32],
    ["Tier  . . . . . :", "ctier", c.tier, 8],
    ["Status  . . . . :", "cstat", c.status, 8],
    ["Notes . . . . . :", "cnote", c.notes, 38],
  ]
  rows.forEach(([label, name, stored, width], i) => {
    const row = top + 2 + i
    fields.push({ row, col: 0, text: label }, ...input(row, 19, width, name, value(s, name, stored)))
    if (name === "ctier") fields.push({ row, col: 19 + width + 3, color: "yellow", text: "BRONZE, SILVER or GOLD" })
    if (name === "cstat") fields.push({ row, col: 19 + width + 3, color: "yellow", text: "ACTIVE, HOLD or CLOSED" })
  })
  const summary = top + 11
  fields.push(
    { row: summary, col: 0, color: "blue", text: RULE },
    {
      row: summary + 1, col: 0,
      text: `Orders ${String(c.orders).padEnd(4)} Invoices ${String(c.invoices).padEnd(4)} Outstanding ${STORE.currency} ${money(c.balance)}`,
    },
    { row: summary + 2, col: 0, color: "yellow", text: "PF5 saves. PF6 lists invoices. PF10 and PF11 step through accounts." },
  )
  return [fields, top + 2, 20]
}

const STOCK_COLUMNS: Column[] = [
  { attr: 0, head: "A", width: 1 },
  { attr: 3, head: "SKU", width: 8 },
  { attr: 13, head: "DESCRIPTION", width: 26 },
  { attr: 41, head: "CAT", width: 4 },
  { attr: 47, head: "QTY", width: 5, right: true },
  { attr: 54, head: "RORD", width: 4, right: true },
  { attr: 60, head: "PRICE", width: 9, right: true },
  { attr: 71, head: "VALUE", width: 8, right: true },
]

function stockListBody(s: AppState): [Field[], number, number] {
  const top = BODY_TOP
  const fields: Field[] = [
    { row: top, col: 0, text: "Position to" },
    { row: top, col: 35, color: "yellow", text: "S=Open  O=Add to an order" },
    ...input(top, 12, 20, "stockfind", value(s, "stockfind", "")),
    ...headings(top + 1, STOCK_COLUMNS),
  ]
  for (let i = 0; i < LIST_ROWS && s.stockTop + i < s.stock.length; i++) {
    const item = s.stock[s.stockTop + i]
    const row = top + 2 + i
    const name = `sel${i}`
    fields.push(
      ...select(row, name, value(s, name, "")),
      cell(row, STOCK_COLUMNS[1], item.sku, categoryColor(item.category)),
      cell(row, STOCK_COLUMNS[2], item.desc),
      cell(row, STOCK_COLUMNS[3], item.category, categoryColor(item.category)),
      cell(row, STOCK_COLUMNS[4], String(item.qty), item.qty <= item.reorder ? "red" : undefined),
      cell(row, STOCK_COLUMNS[5], String(item.reorder)),
      cell(row, STOCK_COLUMNS[6], money(item.price)),
      cell(row, STOCK_COLUMNS[7], money(item.qty * item.price)),
    )
  }
  fields.push(listFooter(s.stock.length, s.stockTop, "stock lines"))
  return [fields, top, 13]
}

function stockDetailBody(s: AppState): [Field[], number, number] {
  const item = s.stock[s.item!]
  const top = BODY_TOP
  const fields: Field[] = [
    { row: top, col: 0, text: "Item code . . . :" },
    { row: top, col: 19, color: "white", text: item.sku },
    { row: top, col: 32, text: "Category" },
    { row: top, col: 42, color: categoryColor(item.category), text: item.category },
    { row: top, col: 50, text: "On hand" },
    { row: top, col: 59, color: item.qty <= item.reorder ? "red" : "green", text: String(item.qty) },
  ]
  const rows: [string, string, string, number][] = [
    ["Description . . :", "idesc", item.desc, 30],
    ["Supplier  . . . :", "isupp", item.supplier, 20],
    ["Bin location  . :", "ibin", item.bin, 6],
    ["Unit price  . . :", "iprice", money(item.price), 10],
    ["Unit cost . . . :", "icost", money(item.cost), 10],
    ["Reorder level . :", "irord", String(item.reorder), 6],
  ]
  rows.forEach(([label, name, stored, width], i) => {
    const row = top + 2 + i
    fields.push({ row, col: 0, text: label }, ...input(row, 19, width, name, value(s, name, stored)))
  })
  const adj = top + 9
  fields.push(
    { row: adj, col: 0, color: "blue", text: RULE },
    { row: adj + 1, col: 0, color: "white", text: "STOCK ADJUSTMENT" },
    { row: adj + 1, col: 22, color: "yellow", text: "R=Receipt in  I=Issue out  A=Adjust count to" },
    { row: adj + 2, col: 0, text: "Movement type . :" },
    ...input(adj + 2, 19, 1, "imove", value(s, "imove", "")),
    { row: adj + 3, col: 0, text: "Quantity  . . . :" },
    ...input(adj + 3, 19, 6, "iqty", value(s, "iqty", ""), true),
    { row: adj + 4, col: 0, text: "Reason  . . . . :" },
    ...input(adj + 4, 19, 24, "ireason", value(s, "ireason", "")),
    { row: adj + 5, col: 0, color: "yellow", text: trunc(`PF5 saves the item and applies any movement. Last goods in ${item.lastIn}.`, COLS - 2) },
  )
  return [fields, top + 2, 20]
}

const BODIES = {
  menu: menuBody,
  custList: custListBody,
  custDetail: custDetailBody,
  stockList: stockListBody,
  stockDetail: stockDetailBody,
}

/** Every field on the screen, and where the host puts the cursor (0-based). */
function screen(s: AppState): { fields: Field[]; cursor: { row: number; col: number } } {
  if (s.page === "closed") return { fields: [], cursor: { row: 0, col: 0 } }
  if (s.page === "signon") {
    const [fields, row, col] = signonScreen(s)
    return { fields, cursor: { row, col } }
  }
  const def = SCREENS[s.page]
  const [body, row, col] = BODIES[s.page](s)
  const titleCol = Math.max(10, Math.floor((COLS - def.title.length) / 2) - 1)
  const fields: Field[] = [
    { row: 0, col: 0, color: "blue", text: def.id },
    { row: 0, col: titleCol, color: "white", text: def.title },
    right(0, day(0), "blue"),
    { row: 1, col: 0, color: "turquoise", text: trunc(`STORE ${STORE.no} ${STORE.name}`, COLS / 2) },
    right(1, `USER ${s.user.padEnd(8)} ROLE ${s.role.padEnd(7)}`, "turquoise"),
    { row: 2, col: 0, color: "blue", text: RULE },
    ...body,
    { row: SEP_ROW, col: 0, color: "blue", text: RULE },
    { row: MSG_ROW, col: 0, color: s.msgErr ? "red" : "green", text: trunc(s.msg, COLS - 2) },
    { row: CMD_ROW, col: 0, color: "white", text: "Command ===>" },
    ...input(CMD_ROW, 13, COLS - 13 - 3, "cmd", value(s, "cmd", "")),
    { row: KEY_ROW, col: 0, color: "turquoise", text: trunc(def.keys, COLS - 2) },
    { row: INFO_ROW, col: 0, color: "yellow", text: trunc(STATUS_LINE, COLS - 2) },
  ]
  return { fields, cursor: row < 0 ? { row: CMD_ROW, col: 14 } : { row, col } }
}

export function inputs(s: AppState): InputField[] {
  return screen(s)
    .fields.filter((f) => f.input)
    .map((f) => ({
      name: f.input!.name,
      row: f.row,
      col: f.col + 1,
      width: f.input!.width,
      hidden: !!f.input!.hidden,
      numeric: !!f.input!.numeric,
      underscore: !!f.input!.underscore,
      value: f.text ?? "",
    }))
}

/** The values the screen arrives with: what a Response would carry untouched. */
export const shown = (s: AppState): Values => Object.fromEntries(inputs(s).map((f) => [f.name, f.value]))

export const cursorOf = (s: AppState) => screen(s).cursor

export interface Cell {
  ch: string
  color: Color
  /** Set on the cells of an input field: its name. */
  input?: string
  /** An input field the host asked to have underscored. */
  underscore?: boolean
}

/** The screen as 24×80 cells — what an AsciiScreenGrab or a CheckValue reads.
 *  Fields are written in order, attribute byte first, as the data stream does. */
export function grid(s: AppState, typed: Values = shown(s)): Cell[][] {
  const flat: Cell[] = Array.from({ length: ROWS * COLS }, () => ({ ch: " ", color: "green" }))
  for (const f of screen(s).fields) {
    const at = f.row * COLS + f.col
    flat[at % flat.length] = { ch: " ", color: "green" }
    const text = f.input ? (f.input.hidden ? "" : (typed[f.input.name] ?? f.text ?? "")) : (f.text ?? "")
    const width = f.input ? f.input.width : text.length
    for (let i = 0; i < width; i++) {
      flat[(at + 1 + i) % flat.length] = { ch: text[i] ?? " ", color: f.color ?? "green", input: f.input?.name, underscore: f.input?.underscore }
    }
  }
  return Array.from({ length: ROWS }, (_, r) => flat.slice(r * COLS, (r + 1) * COLS))
}

export function textAt(cells: Cell[][], row1: number, col1: number, length: number): string {
  return cells[row1 - 1]
    .slice(col1 - 1, col1 - 1 + length)
    .map((c) => c.ch)
    .join("")
}

/* --------------------------------------------------------------------------
   The host's side: what each key does with the fields it was sent.
   -------------------------------------------------------------------------- */

const aidName = (aid: Aid) => (aid === "enter" ? "Enter" : aid === "clear" ? "Clear" : aid.toUpperCase())

/** For the parts of the real application this model leaves out. */
const elsewhere = (what: string) => `${what} is in the full pet store, not this browser demo.`

export function submit(before: AppState, aid: Aid, typed: Values): AppState {
  if (before.page === "closed") return before
  const s: AppState = structuredClone(before)
  s.pending = { ...s.pending, ...typed }
  const info = (msg: string) => ((s.msg = msg), (s.msgErr = false))
  const fail = (msg: string) => ((s.msg = msg), (s.msgErr = true))
  const goTo = (page: Page) => {
    if (s.page !== page) s.pending = {}
    s.page = page
  }
  const signOff = (msg: string) => {
    s.user = ""
    s.role = ""
    s.page = "signon"
    s.pending = {}
    info(msg)
  }
  const scroll = (key: "custTop" | "stockTop", direction: number, count: number) => {
    s[key] = Math.max(0, Math.min(s[key] + direction * LIST_ROWS, count - LIST_ROWS))
    const top = s[key]
    if (direction < 0 && top === 0) info("Top of list.")
    else if (top + LIST_ROWS >= count) info(`Bottom of list. ${count} entries.`)
    else info(`Showing ${top + 1} to ${Math.min(top + LIST_ROWS, count)} of ${count}.`)
  }
  /** The first line the operator marked on a list: [action, index], null for
   *  a mark on an empty line (already reported), undefined for no mark. */
  const lineAction = (count: number, top: number): [string, number] | null | undefined => {
    for (let i = 0; i < LIST_ROWS; i++) {
      const action = (typed[`sel${i}`] ?? "").trim().toUpperCase()
      if (!action) continue
      s.pending[`sel${i}`] = ""
      if (top + i >= count) {
        fail("There is no entry on that line.")
        return null
      }
      return [action, top + i]
    }
    return undefined
  }
  const openCustomer = (id: string) => {
    const index = s.customers.findIndex((c) => c.id === id)
    if (index < 0) {
      fail(`Customer ${id} not found. CUST on its own lists them.`)
      goTo("custList")
      return
    }
    s.cust = index
    goTo("custDetail")
    info(`Account ${s.customers[index].id} ${s.customers[index].name}. PF5 saves changes, PF6 lists invoices.`)
  }
  const openStock = (sku: string) => {
    const index = s.stock.findIndex((item) => item.sku === sku)
    if (index < 0) {
      fail(`Stock item ${sku} not found. STOCK on its own lists them.`)
      goTo("stockList")
      return
    }
    s.item = index
    goTo("stockDetail")
    info(`Item ${s.stock[index].sku}. Enter an adjustment and press PF5.`)
  }
  const selectOption = (n: number) => {
    const entry = MENU.find(([option]) => option === n)
    if (!entry) return fail(`Option ${n} does not exist. Valid options are 1 to ${MENU.length}.`)
    const [, label, command, page] = entry
    if (!page) return fail(elsewhere(label))
    goTo(page)
    info(`${label}. Command ${command} reaches this screen from anywhere.`)
  }

  /* --- sign on ---------------------------------------------------------- */
  if (s.page === "signon") {
    if (aid === "pf3") return { ...CLOSED }
    if (aid === "clear") {
      s.pending = {}
      info("Cleared.")
      return s
    }
    if (aid !== "enter") {
      fail("Press Enter to sign on, or PF3 to disconnect.")
      return s
    }
    const user = (typed.user ?? "").trim().toUpperCase()
    const pass = (typed.pass ?? "").trim()
    if (!user) fail("A user id is required.")
    else if (!pass) fail("A password is required. Any password is accepted on this sample.")
    else if (user.length > 8) fail("User id must be 8 characters or fewer.")
    else if (USERS[user]?.locked) fail(`User ${user} is locked. Sign on as ADMIN and unlock it on PET720.`)
    else {
      s.user = user
      s.role = USERS[user]?.role ?? (user.startsWith("ADM") || user.startsWith("MGR") ? "MANAGER" : "CLERK")
      s.pending = {}
      s.page = "menu"
      info(`Signed on as ${user} with role ${s.role}. Type a menu option or a command.`)
    }
    return s
  }

  /* --- keys every screen shares ----------------------------------------- */
  const page = s.page as keyof typeof SCREENS
  switch (aid) {
    case "pf3":
      if (page === "menu") {
        signOff("Signed off. Sign on again to continue.")
        return s
      }
      s.pending = {}
      goTo(SCREENS[page].parent)
      info(`Returned to ${SCREENS[s.page as keyof typeof SCREENS].title}.`)
      return s
    case "pf1":
      fail(elsewhere("Help"))
      return s
    case "pf12":
      goTo("menu")
      info("Main menu.")
      return s
    case "pf13":
      fail(elsewhere("TERMINAL AND MODEL INFORMATION"))
      return s
    case "pf9":
      fail("This is a Model 2 terminal: 24x80 is all it has. Reconnect as model 3, 4 or 5.")
      return s
    case "clear":
      s.pending = {}
      info("Screen input cleared.")
      return s
  }

  /* --- the command line outranks the rest of the screen ----------------- */
  let unknown = ""
  if (aid === "enter") {
    const command = (typed.cmd ?? "").trim()
    if (command) {
      s.pending.cmd = ""
      if (runCommand(command.toUpperCase())) return s
      unknown = command
    }
  }

  function runCommand(raw: string): boolean {
    const [verb, ...rest] = raw.split(/\s+/)
    const arg = rest.join(" ")
    switch (verb) {
      case "MENU": case "MAIN": case "=X": case "HOME":
        goTo("menu")
        info("Main menu.")
        return true
      case "CUST": case "CUSTOMER": case "CUSTOMERS":
        if (arg) openCustomer(arg)
        else {
          goTo("custList")
          info("Customer enquiry. Type S beside an account, or try CUST C0001.")
        }
        return true
      case "STOCK": case "CAT": case "CATALOGUE": case "CATALOG": case "ITEM":
        if (arg) openStock(arg)
        else {
          goTo("stockList")
          info("Stock catalogue. Type S beside an item, or try STOCK LIV-0001.")
        }
        return true
      case "OFF": case "SIGNOFF": case "LOGOFF": case "QUIT":
        signOff("Signed off.")
        return true
      case "TOP":
        s.custTop = 0
        s.stockTop = 0
        info("Top of list.")
        return true
      case "SIZE": case "SWITCH": case "ALT":
        fail("This is a Model 2 terminal: 24x80 is all it has. Reconnect as model 3, 4 or 5.")
        return true
      case "NEWCUST": case "ADDCUST": case "CHECK": case "REORDER": case "LOWSTOCK": case "ORDER": case "ORDERS":
      case "POS": case "SELL": case "NEWORDER": case "ENTRY": case "INV": case "INVC": case "INVOICE": case "INVOICES":
      case "PAY": case "PAYMENT": case "PAYMENTS": case "PAYHIST": case "RECEIPTS": case "ADMIN": case "BO":
      case "BACKOFFICE": case "BACK": case "CONFIG": case "PARM": case "PARMS": case "SETUP": case "USERS": case "SEC":
      case "SECURITY": case "JOBS": case "HOUSEKEEPING": case "BATCH": case "MAINT": case "AUDIT": case "LOG": case "RPT":
      case "REPORT": case "REPORTS": case "SALES": case "VALUE": case "VALUATION": case "BALANCE": case "BALANCES":
      case "DEBT": case "INFO": case "TERM": case "TERMINAL": case "MODEL": case "HELP": case "?":
        fail(elsewhere(verb))
        return true
    }
    if (/^\d+$/.test(verb) && s.page === "menu") {
      selectOption(Number(verb))
      return true
    }
    return false
  }

  /* --- the screen's own handling ---------------------------------------- */
  const noAction = (where: string) => info(`Key ${aidName(aid)} has no action on ${where}.`)
  switch (page) {
    case "menu": {
      if (aid !== "enter") {
        noAction("the main menu")
        break
      }
      const opt = (typed.opt ?? "").trim()
      if (!opt) fail("Enter an option number, or a command such as CUST or STOCK.")
      else if (!/^\d+$/.test(opt)) fail(`"${opt}" is not an option number. Valid options are 1 to ${MENU.length}.`)
      else {
        s.pending.opt = ""
        selectOption(Number(opt))
      }
      break
    }
    case "custList": {
      if (aid === "pf7" || aid === "pf8") scroll("custTop", aid === "pf7" ? -1 : 1, s.customers.length)
      else if (aid === "pf5") fail(elsewhere("Adding an account"))
      else if (aid !== "enter") noAction("the customer list")
      else {
        const picked = lineAction(s.customers.length, s.custTop)
        if (picked) {
          const [action, index] = picked
          const c = s.customers[index]
          if (action === "S" || action === "U") {
            s.cust = index
            goTo("custDetail")
            info(`Account ${c.id} ${c.name}.`)
          } else if (action === "D") {
            if (s.role !== "ADMIN" && s.role !== "MANAGER")
              fail(`Closing an account needs role ADMIN or MANAGER. You are signed on as ${s.role}.`)
            else if (c.status === "CLOSED") fail(`Account ${c.id} is already closed.`)
            else if (c.balance > 0)
              fail(`Account ${c.id} cannot be closed with ${STORE.currency} ${money(c.balance)} outstanding.`)
            else {
              c.status = "CLOSED"
              info(`Account ${c.id} closed.`)
            }
          } else if (action === "I") fail(elsewhere("Invoice enquiry"))
          else fail(`"${action}" is not a line action. Use S, U, D or I.`)
        } else if (picked === undefined) {
          const find = (typed.custfind ?? "").trim().toUpperCase()
          if (find) {
            s.pending.custfind = ""
            const index = s.customers.findIndex((c) => c.id.startsWith(find) || c.name.includes(find) || c.town.includes(find))
            if (index < 0) fail(`No account matches "${find}".`)
            else {
              s.custTop = Math.max(0, Math.min(index, s.customers.length - LIST_ROWS))
              info(`Positioned at ${s.customers[index].id} ${s.customers[index].name}.`)
            }
          } else info("Type S beside an account and press Enter, or use Position to.")
        }
      }
      break
    }
    case "custDetail": {
      const step = (direction: number) => {
        const next = s.cust! + direction
        if (next < 0 || next >= s.customers.length) return fail(`There is no ${direction < 0 ? "previous" : "next"} account.`)
        s.cust = next
        s.pending = {}
        info(`Account ${s.customers[next].id} ${s.customers[next].name}.`)
      }
      if (aid === "pf10" || aid === "pf11") step(aid === "pf10" ? -1 : 1)
      else if (aid === "pf5") fail(elsewhere("Saving an account"))
      else if (aid === "pf6") fail(elsewhere("Invoice enquiry"))
      else if (aid === "enter") info(`Account ${s.customers[s.cust!].id}. Press PF5 to save your changes.`)
      else noAction("customer maintenance")
      break
    }
    case "stockList": {
      if (aid === "pf7" || aid === "pf8") scroll("stockTop", aid === "pf7" ? -1 : 1, s.stock.length)
      else if (aid === "pf6") fail(elsewhere("The reorder report"))
      else if (aid !== "enter") noAction("the stock catalogue")
      else {
        const picked = lineAction(s.stock.length, s.stockTop)
        if (picked) {
          const [action, index] = picked
          const item = s.stock[index]
          if (action === "S" || action === "U") {
            s.item = index
            goTo("stockDetail")
            info(`Item ${item.sku}. ${item.qty} on hand.`)
          } else if (action === "O") fail(elsewhere("Order entry"))
          else fail(`"${action}" is not a line action. Use S to open or O to add to an order.`)
        } else if (picked === undefined) {
          const find = (typed.stockfind ?? "").trim().toUpperCase()
          if (find) {
            s.pending.stockfind = ""
            const index = s.stock.findIndex(
              (i) => i.sku.startsWith(find) || i.desc.includes(find) || i.category === find || i.supplier.includes(find),
            )
            if (index < 0) fail(`No stock line matches "${find}".`)
            else {
              s.stockTop = Math.max(0, Math.min(index, s.stock.length - LIST_ROWS))
              info(`Positioned at ${s.stock[index].sku} ${s.stock[index].desc}.`)
            }
          } else info("Type S beside an item and press Enter, or use Position to.")
        }
      }
      break
    }
    case "stockDetail": {
      const item = s.stock[s.item!]
      if (aid === "pf10" || aid === "pf11") {
        const next = s.item! + (aid === "pf10" ? -1 : 1)
        if (next < 0 || next >= s.stock.length) fail(`There is no ${aid === "pf10" ? "previous" : "next"} item.`)
        else {
          s.item = next
          s.pending = {}
          info(`Item ${s.stock[next].sku} ${s.stock[next].desc}.`)
        }
      } else if (aid === "pf5") saveStockItem(item)
      else if (aid === "enter") info(`Item ${item.sku}. Press PF5 to apply.`)
      else noAction("stock maintenance")
      break
    }
  }

  function saveStockItem(item: StockItem) {
    const field = (name: string) => (typed[name] ?? "").trim()
    const desc = field("idesc").toUpperCase()
    const price = parseMoney(field("iprice"))
    const cost = parseMoney(field("icost"))
    const reorder = parseCount(field("irord"))
    if (!desc) return fail("Description is required.")
    if (price === null || price <= 0) return fail(`Unit price "${field("iprice")}" is not a valid amount. Use a value such as 12.99.`)
    if (cost === null || cost < 0) return fail(`Unit cost "${field("icost")}" is not a valid amount.`)
    if (cost > price) return fail(`Unit cost ${money(cost)} is above the unit price ${money(price)}. Check the figures.`)
    if (reorder === null) return fail(`Reorder level "${field("irord")}" must be a number between 0 and 99999.`)

    const move = field("imove").toUpperCase()
    const qtyText = field("iqty")
    let movement = ""
    if (move || qtyText) {
      if (!["R", "I", "A"].includes(move)) return fail(`Movement type must be R, I or A, not "${move}".`)
      const qty = parseCount(qtyText)
      if (qty === null) return fail(`Movement quantity "${qtyText}" must be a number between 0 and 99999.`)
      if (!field("ireason")) return fail("A reason is required for a stock movement.")
      if (move === "R") {
        item.qty += qty
        item.lastIn = day(0)
        movement = `received ${qty}`
      } else if (move === "I") {
        if (qty > item.qty) return fail(`Cannot issue ${qty}: only ${item.qty} of ${item.sku} on hand.`)
        item.qty -= qty
        movement = `issued ${qty}`
      } else {
        item.qty = qty
        movement = `count adjusted to ${qty}`
      }
    }
    Object.assign(item, {
      desc, price, cost, reorder,
      supplier: field("isupp").toUpperCase(),
      bin: field("ibin").toUpperCase(),
    })
    s.pending = {}
    info(movement ? `Item ${item.sku} saved and ${movement}. ${item.qty} on hand.` : `Item ${item.sku} saved. ${item.qty} on hand.`)
  }

  // An unrecognised command still lets the screen have its Enter, but is
  // reported unless the screen had something more urgent to say.
  if (unknown && !s.msgErr) fail(`"${unknown}" is not a command on this screen. Type HELP for the list.`)
  return s
}

function parseCount(text: string): number | null {
  if (!/^\d+$/.test(text)) return null
  const n = Number(text)
  return n <= 99999 ? n : null
}

/** "1299", "12.99" and "1,299.00" all read, as the real screen accepts. */
function parseMoney(text: string): number | null {
  const m = /^(-?)([\d,]*)(?:\.(\d{1,2}))?$/.exec(text)
  if (!text || !m || (!m[2] && m[3] === undefined)) return null
  const whole = Number(m[2].replace(/,/g, "") || "0")
  if (whole > 9999999) return null
  const pence = whole * 100 + Number((m[3] ?? "").padEnd(2, "0") || "0")
  return m[1] ? -pence : pence
}

/* --------------------------------------------------------------------------
   Recording: the steps 3270Connect's workflow format would hold for what the
   visitor just did. Keys are the real ones — Type, Coordinates, Text — and
   coordinates are 1-based.
   -------------------------------------------------------------------------- */

export interface Step {
  Type: string
  Coordinates?: { Row: number; Column: number; Length?: number }
  Text?: string
}

const at = (row: number, col: number, length?: number) =>
  length === undefined ? { Row: row + 1, Column: col + 1 } : { Row: row + 1, Column: col + 1, Length: length }

export const OPENING_STEPS: Step[] = [
  { Type: "Connect" },
  { Type: "CheckValue", Coordinates: at(0, 1, 6), Text: "PET010" },
]

const keyStep = (aid: Aid) =>
  aid === "enter" ? "PressEnter" : aid === "clear" ? "PressClear" : `PressPF${aid.slice(2)}`

/** The steps a key adds: the fields the operator changed, the key, then a
 *  check on whatever the host answered with. Passwords are recorded as a
 *  placeholder for an injection file, never as the characters typed. */
export function stepsFor(before: AppState, aid: Aid, typed: Values, after: AppState): Step[] {
  const steps: Step[] = []
  if (aid !== "clear") {
    for (const field of inputs(before)) {
      const text = typed[field.name] ?? ""
      if (text === field.value) continue
      steps.push({ Type: "FillString", Coordinates: at(field.row, field.col), Text: field.hidden ? "{{password}}" : text })
    }
  }
  steps.push({ Type: keyStep(aid) })

  if (after.page === "closed") steps.push({ Type: "Disconnect" })
  else if (after.msgErr) {
    const text = trunc(after.msg, COLS - 2)
    steps.push({ Type: "CheckValue", Coordinates: at(MSG_ROW, 1, text.length), Text: text })
  } else steps.push({ Type: "CheckValue", Coordinates: at(0, 1, 6), Text: screenId(after.page) })
  return steps
}

export function workflowJson(steps: Step[]): string {
  return JSON.stringify({ Host: "localhost", Port: 3270, Steps: steps }, null, 2)
}

/* --------------------------------------------------------------------------
   Replay: run a recorded workflow against the same model, one frame per step,
   the way a 3270Connect worker would. CheckValue really compares, so a frame
   can fail.
   -------------------------------------------------------------------------- */

export interface Frame {
  cells: Cell[][]
  step: Step
  ok: boolean
}

const PLACEHOLDER = "s3cret" // stands in for {{password}} from an injection file

export function replay(steps: Step[]): Frame[] {
  let state: AppState = { ...CLOSED }
  let typed: Values = {}
  const frames: Frame[] = []

  for (const step of steps) {
    let ok = true
    switch (step.Type) {
      case "Connect":
        state = connect()
        typed = shown(state)
        break
      case "FillString": {
        const field = inputs(state).find(
          (f) => f.row + 1 === step.Coordinates?.Row && f.col + 1 === step.Coordinates?.Column,
        )
        if (!field) ok = false
        else typed = { ...typed, [field.name]: step.Text === "{{password}}" ? PLACEHOLDER : (step.Text ?? "") }
        break
      }
      case "CheckValue": {
        const c = step.Coordinates!
        ok = state.page !== "closed" && textAt(grid(state, typed), c.Row, c.Column, c.Length ?? 0) === step.Text
        break
      }
      case "Disconnect":
        state = { ...CLOSED }
        break
      default: {
        const key = /^Press(Enter|Clear|PF\d+)$/.exec(step.Type)?.[1]
        if (!key || state.page === "closed") ok = false
        else {
          state = submit(state, key.toLowerCase() as Aid, typed)
          typed = shown(state)
        }
      }
    }
    frames.push({ cells: grid(state, typed), step, ok })
    if (!ok) break
  }
  return frames
}
