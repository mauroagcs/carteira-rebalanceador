# -*- coding: utf-8 -*-
"""Lista de ativos para o autocomplete. t=ticker, n=nome, c=moeda.

Uso, a partir de qualquer pasta:
    python3 tools/tickers.py            troca o bloco TICKERS dentro do index.html
    python3 tools/tickers.py --arquivo  só gera tools/tickers.js, sem tocar no app

Depois de trocar o bloco, rode python3 tools/verificar.py antes de publicar.
"""
import os, re, sys

PASTA = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(PASTA)
INDEX = os.path.join(RAIZ, "index.html")
sys.path.insert(0, PASTA)          # para achar avenue.py ao lado deste arquivo

BR_ACOES = [
("ABEV3","Ambev"),("ALOS3","Allos"),("ALPA4","Alpargatas"),("ALUP11","Alupar"),
("AMBP3","Ambipar"),("ASAI3","Assaí"),("AURE3","Auren Energia"),
("AZUL4","Azul"),("B3SA3","B3"),("BBAS3","Banco do Brasil"),("BBDC3","Bradesco ON"),
("BBDC4","Bradesco PN"),("BBSE3","BB Seguridade"),("BEEF3","Minerva"),("BLAU3","Blau Farmacêutica"),
("BPAC11","BTG Pactual"),("BRAP4","Bradespar"),("BRKM5","Braskem"),
("CAML3","Camil"),("CBAV3","CBA"),("CEAB3","C&A"),
("CMIG3","Cemig ON"),("CMIG4","Cemig PN"),("CMIN3","CSN Mineração"),("COGN3","Cogna"),
("CPFE3","CPFL Energia"),("CPLE3","Copel ON"),("CPLE6","Copel PNB"),("CRFB3","Carrefour Brasil"),
("CSAN3","Cosan"),("CSMG3","Copasa"),("CSNA3","CSN"),("CURY3","Cury"),
("CVCB3","CVC"),("CYRE3","Cyrela"),("DASA3","Dasa"),("DIRR3","Direcional"),
("DXCO3","Dexco"),("EGIE3","Engie Brasil"),
("ELMD3","Eletromidia"),("ENEV3","Eneva"),("ENGI11","Energisa"),
("EQTL3","Equatorial"),("EVEN3","Even"),("EZTC3","EZTEC"),("FESA4","Ferbasa"),
("FLRY3","Fleury"),("GGBR4","Gerdau PN"),("GMAT3","Grupo Mateus"),("GGPS3","GPS"),("GOAU4","Metalúrgica Gerdau"),
("GOLL4","Gol"),("GRND3","Grendene"),("GUAR3","Guararapes"),("HAPV3","Hapvida"),
("HBSA3","Hidrovias do Brasil"),("HYPE3","Hypera"),("IGTI11","Iguatemi"),("INTB3","Intelbras"),
("IRBR3","IRB Brasil"),("ITSA3","Itaúsa ON"),("ITSA4","Itaúsa PN"),("ITUB3","Itaú Unibanco ON"),
("ITUB4","Itaú Unibanco PN"),("JHSF3","JHSF"),("KEPL3","Kepler Weber"),
("KLBN3","Klabin ON"),("KLBN4","Klabin PN"),("KLBN11","Klabin Unit"),("LAVV3","Lavvi"),
("LEVE3","Mahle Metal Leve"),("LIGT3","Light"),("LOGG3","LOG CP"),("LREN3","Lojas Renner"),
("LWSA3","Locaweb"),("MATD3","Mater Dei"),("MDIA3","M. Dias Branco"),("MGLU3","Magazine Luiza"),
("MRVE3","MRV"),("MULT3","Multiplan"),("MYPK3","Iochpe-Maxion"),
("NEOE3","Neoenergia"),("ONCO3","Oncoclínicas"),
("ORVR3","Orizon"),("PCAR3","Pão de Açúcar"),("PETR3","Petrobras ON"),("PETR4","Petrobras PN"),
("PGMN3","Pague Menos"),("PLPL3","Plano & Plano"),("PNVL3","Panvel"),
("POMO4","Marcopolo"),("PRIO3","PRIO"),("PSSA3","Porto Seguro"),("RADL3","Raia Drogasil"),
("RAIL3","Rumo"),("RANI3","Irani"),("RDOR3","Rede D'Or"),
("RENT3","Localiza"),("SANB11","Santander Brasil"),("SAPR11","Sanepar Unit"),("SBFG3","Grupo SBF"),
("SBSP3","Sabesp"),("SIMH3","Simpar"),("SLCE3","SLC Agrícola"),("SMFT3","Smart Fit"),
("SMTO3","São Martinho"),("SRNA3","Serena Energia"),("STBP3","Santos Brasil"),("SUZB3","Suzano"),
("SYNE3","SYN"),("TAEE11","Taesa Unit"),("TASA4","Taurus"),("TEND3","Tenda"),
("TIMS3","TIM"),("TOTS3","Totvs"),("TTEN3","3tentos"),
("TUPY3","Tupy"),("UGPA3","Ultrapar"),("UNIP6","Unipar"),("USIM5","Usiminas"),
("VALE3","Vale"),("VAMO3","Vamos"),("VBBR3","Vibra Energia"),("VIVA3","Vivara"),
("VIVT3","Vivo"),("VULC3","Vulcabras"),("WEGE3","WEG"),("YDUQ3","Yduqs"),
("ZAMP3","Zamp"),("AGRO3","BrasilAgro"),
("CSUD3","CSU Digital","CARD3"),("CASH3","Méliuz"),("ROMI3","Romi"),
("APER3","Alper Seguros"),("USIM3","Usiminas ON"),("WIZC3","Wiz Co"),
("TGMA3","Tegma"),("POSI3","Positivo"),("MILS3","Mills"),("RAPT4","Randoncorp"),
("FRAS3","Frasle Mobility"),("EUCA4","Eucatex"),("SHUL4","Schulz"),
("CGRA4","Grazziotin"),("LOGN3","Log-In"),("PTBL3","PBG Portobello"),

("AZZA3","Azzas 2154","ARZZ3"),("MBRF3","MBRF (BRF + Marfrig)","BRFS3"),
("MOTV3","Motiva (ex-CCR)","CCRO3"),("AXIA3","Axia Energia ON","ELET3"),
("AXIA5","Axia Energia PNA","ELET5"),("AXIA6","Axia Energia PNB","ELET6"),
("EMBJ3","Embraer","EMBR3"),("NATU3","Natura","NTCO3"),
("SAUD3","Bradsaúde (ex-Odontoprev)","ODPV3"),("AUAU3","Grupo Petz Cobasi","PETZ3"),
("RAIZ55","Raízen PNA","RAIZ4"),("ISAE3","ISA Energia Brasil ON","TRPL3"),
("ISAE4","ISA Energia Brasil PN","TRPL4"),("JBSS32","JBS (BDR)","JBSS3"),
("BRAV3","Brava Energia","RRRP3"),("ECOM3","Economática","TRAD3"),

]

BR_FII = [
("AFHI11","AF Invest CRI"),("ALZR11","Alianza Trust Renda"),("BCFF11","BTG Fundo de Fundos"),
("BCIA11","Bradesco Carteira Imobiliária"),("BRCO11","Bresco Logística"),("BRCR11","BC Fund"),
("BTCI11","BTG CRI"),("BTLG11","BTG Logística"),("CPTS11","Capitânia Securities"),
("CLIN11","Clave Índices"),("DEVA11","Devant Recebíveis"),("FIIB11","Industrial do Brasil"),
("GARE11","Guardian Real Estate"),("GGRC11","GGR Covepi Renda"),("HCTR11","Hectare CE"),
("HFOF11","Hedge Top FOFII"),("HGBS11","Hedge Brasil Shopping"),("HGCR11","CSHG Recebíveis"),
("HGLG11","CSHG Logística"),("HGPO11","CSHG Prime Offices"),("HGRE11","CSHG Real Estate"),
("HGRU11","CSHG Renda Urbana"),("HSLG11","HSI Logística"),("HSML11","HSI Malls"),
("IRDM11","Iridium Recebíveis"),("JSRE11","JS Real Estate"),("KFOF11","Kinea FOF"),
("KNCR11","Kinea Rendimentos"),("KNHY11","Kinea High Yield"),("KNIP11","Kinea Índices de Preços"),
("KNRI11","Kinea Renda Imobiliária"),("KNSC11","Kinea Securities"),("LVBI11","VBI Logístico"),
("MALL11","Malls Brasil Plural"),("MCCI11","Mauá Capital Recebíveis"),("MGFF11","Mogno FOF"),
("MXRF11","Maxi Renda"),("OUJP11","Ourinvest JPP"),("PATL11","Pátria Logística"),
("PLCR11","Plural Recebíveis"),("PORD11","Polo Recebíveis"),("PVBI11","VBI Prime Properties"),
("RBRF11","RBR Alpha FOF"),("RBRP11","RBR Properties"),("RBRR11","RBR High Grade"),
("RECR11","REC Recebíveis"),("RVBI11","VBI Reits FOF"),("RZAK11","Riza Akin"),
("RZTR11","Riza Terrax"),("SARE11","Santander Renda de Aluguéis"),("SNCI11","Suno Recebíveis"),
("TEPP11","Tellus Properties"),("TRXF11","TRX Real Estate"),("URPR11","Urca Prime Renda"),
("VCJR11","Vectis Juros Real"),("VGHF11","Valora Hedge Fund"),("VGIR11","Valora CRI"),
("VILG11","Vinci Logística"),("VINO11","Vinci Offices"),("VISC11","Vinci Shopping Centers"),
("VRTA11","Fator Verità"),("XPCI11","XP Crédito Imobiliário"),("XPIN11","XP Industrial"),
("XPLG11","XP Log"),("XPML11","XP Malls"),("RCRB11","Rio Bravo Renda Corporativa"),
("RBED11","RB Capital Educacional"),
]

BR_ETF = [
("BOVA11","iShares Ibovespa"),("BOVV11","It Now Ibovespa"),("PIBB11","It Now IBrX-50"),
("SMAL11","iShares Small Cap"),("DIVO11","It Now Dividendos"),("IVVB11","iShares S&P 500"),
("NASD11","Investo Nasdaq-100"),("WRLD11","Investo MSCI World"),("ACWI11","iShares ACWI"),
("EURP11","Investo Europa"),("GOLD11","Investo Ouro"),("HASH11","Hashdex Crypto"),
("QBTC11","QR Bitcoin"),("BITH11","Hashdex Bitcoin"),("XFIX11","Trend Fundos Imobiliários"),
("IMAB11","It Now IMA-B"),("B5P211","It Now IMA-B 5"),("IB5M11","iShares IMA-B 5+"),
("IRFM11","It Now IRF-M"),("LFTS11","It Now Tesouro Selic"),("FIXA11","Investo Pré-fixado"),
]

US_ACOES = [
("AAPL","Apple"),("MSFT","Microsoft"),("GOOGL","Alphabet A"),("GOOG","Alphabet C"),
("AMZN","Amazon"),("META","Meta Platforms"),("NVDA","NVIDIA"),("TSLA","Tesla"),
("BRK.B","Berkshire Hathaway B"),("JPM","JPMorgan Chase"),("V","Visa"),("MA","Mastercard"),
("UNH","UnitedHealth"),("JNJ","Johnson & Johnson"),("PG","Procter & Gamble"),("HD","Home Depot"),
("XOM","Exxon Mobil"),("CVX","Chevron"),("KO","Coca-Cola"),("PEP","PepsiCo"),
("COST","Costco"),("WMT","Walmart"),("DIS","Disney"),("NFLX","Netflix"),
("ADBE","Adobe"),("CRM","Salesforce"),("AMD","AMD"),("INTC","Intel"),
("CSCO","Cisco"),("ORCL","Oracle"),("QCOM","Qualcomm"),("TXN","Texas Instruments"),
("AVGO","Broadcom"),("PFE","Pfizer"),("MRK","Merck"),("ABBV","AbbVie"),
("LLY","Eli Lilly"),("TMO","Thermo Fisher"),("ABT","Abbott"),("MCD","McDonald's"),
("NKE","Nike"),("SBUX","Starbucks"),("BA","Boeing"),("CAT","Caterpillar"),
("GE","GE Aerospace"),("MMM","3M"),("HON","Honeywell"),("UPS","UPS"),
("LMT","Lockheed Martin"),("RTX","RTX"),("T","AT&T"),("VZ","Verizon"),
("CMCSA","Comcast"),("BAC","Bank of America"),("WFC","Wells Fargo"),("GS","Goldman Sachs"),
("MS","Morgan Stanley"),("C","Citigroup"),("AXP","American Express"),("BLK","BlackRock"),
("SCHW","Charles Schwab"),("PYPL","PayPal"),("SHOP","Shopify"),("UBER","Uber"),
("ABNB","Airbnb"),("PLTR","Palantir"),("COIN","Coinbase"),("MELI","MercadoLibre"),
("SPOT","Spotify"),("ASML","ASML"),("TSM","TSMC"),("BABA","Alibaba"),
("NU","Nu Holdings"),("LIN","Linde"),("NOW","ServiceNow"),("ISRG","Intuitive Surgical"),
("BKNG","Booking Holdings"),("AMAT","Applied Materials"),("MU","Micron"),("ARM","Arm Holdings"),
]

US_ETF = [
("VOO","Vanguard S&P 500"),("VTI","Vanguard Total Stock Market"),("SPY","SPDR S&P 500"),
("QQQ","Invesco Nasdaq-100"),("IVV","iShares Core S&P 500"),("VXUS","Vanguard Total International"),
("VT","Vanguard Total World"),("SCHD","Schwab US Dividend"),("VYM","Vanguard High Dividend"),
("DGRO","iShares Dividend Growth"),("JEPI","JPMorgan Equity Premium"),("BND","Vanguard Total Bond"),
("TLT","iShares 20+ Year Treasury"),("GLD","SPDR Gold"),("IAU","iShares Gold"),
("VNQ","Vanguard Real Estate"),("SCHH","Schwab US REIT"),("XLRE","Real Estate Select Sector"),
("VWO","Vanguard Emerging Markets"),("IEFA","iShares Core MSCI EAFE"),
]

US_REIT = [
("O","Realty Income"),("VICI","VICI Properties"),("SPG","Simon Property"),("PLD","Prologis"),
("AMT","American Tower"),("CCI","Crown Castle"),("EQIX","Equinix"),("PSA","Public Storage"),
("DLR","Digital Realty"),("WELL","Welltower"),("AVB","AvalonBay"),("EQR","Equity Residential"),
("MAA","Mid-America Apartment"),("ESS","Essex Property"),("INVH","Invitation Homes"),
("AMH","American Homes 4 Rent"),("STAG","STAG Industrial"),("NNN","NNN REIT"),
("WPC","W. P. Carey"),("ADC","Agree Realty"),("IRM","Iron Mountain"),("EXR","Extra Space Storage"),
("CUBE","CubeSmart"),("MPW","Medical Properties Trust"),("OHI","Omega Healthcare"),
("VTR","Ventas"),("BXP","BXP"),("KIM","Kimco Realty"),("REG","Regency Centers"),
("FRT","Federal Realty"),("BRX","Brixmor"),("EPR","EPR Properties"),("GLPI","Gaming & Leisure"),
("LAMR","Lamar Advertising"),("SBAC","SBA Communications"),("ARE","Alexandria Real Estate"),
("SLG","SL Green"),("VNO","Vornado"),("CPT","Camden Property"),("UDR","UDR"),
("ELS","Equity LifeStyle"),("SUI","Sun Communities"),("CUZ","Cousins Properties"),
]

CRIPTO = [
("BTC","Bitcoin"),("ETH","Ethereum"),("SOL","Solana"),("BNB","BNB"),
("XRP","XRP"),("ADA","Cardano"),("AVAX","Avalanche"),("DOT","Polkadot"),
("LINK","Chainlink"),("MATIC","Polygon"),("DOGE","Dogecoin"),("LTC","Litecoin"),
("USDT","Tether"),("USDC","USD Coin"),
]

RENDA_FIXA = [
("Tesouro Selic","Tesouro Direto"),("Tesouro IPCA+","Tesouro Direto"),
("Tesouro IPCA+ com Juros","Tesouro Direto"),("Tesouro Prefixado","Tesouro Direto"),
("Tesouro Renda+","Tesouro Direto"),("Tesouro Educa+","Tesouro Direto"),
("CDB","Renda fixa bancária"),("LCI","Renda fixa isenta"),("LCA","Renda fixa isenta"),
("CRI","Crédito imobiliário"),("CRA","Crédito do agronegócio"),("Debênture","Crédito privado"),
("Fundo DI","Fundo de renda fixa"),("Poupança","Renda fixa"),
]

import avenue
UCITS_AVENUE = avenue.entradas()

# códigos nativos da Xetra, em euro: úteis para quem usa Inter/IBKR
UCITS_EUR = [
("VWCE","Vanguard FTSE All-World Acc"),("SXR8","iShares Core S&P 500 Acc"),
("EUNL","iShares Core MSCI World Acc"),("IS3N","iShares Core MSCI EM IMI Acc"),
("IUSQ","iShares MSCI ACWI Acc"),("XDWD","Xtrackers MSCI World 1C"),
("XDWL","Xtrackers MSCI World 1D"),("EUNU","iShares Core Global Aggregate"),
("SPYD","SPDR S&P US Dividend Aristocrats"),("SPPW","SPDR MSCI World Acc"),
("VUAG","Vanguard S&P 500 Acc"),("XSWD","Xtrackers MSCI World Small Cap"),
]

GROUPS = [
    (BR_ACOES, "BRL", "Ação BR", "Ações BR"),
    (BR_FII,   "BRL", "FII", "FIIs"),
    (BR_ETF,   "BRL", "ETF BR", "ETFs BR"),
    (US_ACOES, "USD", "Stock", "Stocks"),
    (US_ETF,   "USD", "ETF US", "ETFs EUA"),
    (US_REIT,  "USD", "REIT", "REITs"),
    (UCITS_AVENUE,"USD","ETF irlandês","ETFs irlandeses"),
    (UCITS_EUR,"EUR", "ETF irlandês (Xetra)","ETFs irlandeses"),
    (CRIPTO,   "USD", "Cripto", "Cripto"),
    (RENDA_FIXA,"BRL","Renda fixa", "Renda fixa"),
]

def build_js():
    seen = {}
    repetidos = []
    rows = []
    for grupo in GROUPS:
        items, cur, kind = grupo[0], grupo[1], grupo[2]
        cat = grupo[3] if len(grupo) > 3 else kind
        for entry in items:
            t, n = entry[0], entry[1]
            ex = entry[2] if len(entry) > 2 else ""
            k = entry[3] if len(entry) > 3 else kind
            if t in seen:
                repetidos.append((t, seen[t], cat))
                continue
            seen[t] = cat
            rows.append('["%s","%s","%s","%s","%s","%s"]' % (t, n.replace('"', ''), cur, k, ex, cat))
    for t, primeiro, depois in repetidos:
        print("AVISO: %s aparece mais de uma vez (em %s e em %s); ficou só a "
              "primeira." % (t, primeiro, depois), file=sys.stderr)
    rows.sort()
    return ("const TICKERS=[\n" + ",\n".join(rows) +
            "\n].map(function(r){return {t:r[0],n:r[1],c:r[2],k:r[3],e:r[4],g:r[5]};});\n")


# O bloco vai de "const TICKERS=[" até o ".map(...);" que fecha a lista.
BLOCO = re.compile(
    r"const TICKERS=\[\n.*?\n\]\.map\(function\(r\)\{return \{[^}]*\};\}\);\n",
    re.S)


def trocar_no_index(js):
    html = open(INDEX, encoding="utf-8").read()
    achados = BLOCO.findall(html)
    if len(achados) != 1:
        sys.exit("ERRO: esperava achar o bloco TICKERS exatamente uma vez no "
                 "index.html e achei %d. Nada foi alterado." % len(achados))
    if achados[0] == js:
        print("index.html já está com esta lista. Nada a fazer.")
        return
    novo = BLOCO.sub(lambda m: js, html, count=1)
    with open(INDEX, "w", encoding="utf-8", newline="") as f:
        f.write(novo)
    print("index.html atualizado. Rode python3 tools/verificar.py antes de publicar.")


if __name__ == "__main__":
    js = build_js()
    print("entradas:", js.count('\n["'), "bytes:", len(js))
    if "--arquivo" in sys.argv[1:]:
        destino = os.path.join(PASTA, "tickers.js")
        open(destino, "w", encoding="utf-8").write(js)
        print("gerado:", destino)
    else:
        trocar_no_index(js)
