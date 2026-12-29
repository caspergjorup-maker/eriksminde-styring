# Aftaler

- [x] Samlet aftaleregister med medlemsadgang og bevaring af eksisterende aftaler
- [x] Aftaler i venstremenuen med oprettelse, redigering, dokument og betalingsoplysninger
- [x] Flyt aftaleadministration fra jord, bygninger og jagt; opdater overblik, kort og MCP
- [x] Tests og kontrol med en indlogget bruger på computer og mobil

# Fuldskærm på kort

- [x] Fuldskærm og Luk fuldskærm på markkort og bygningsplan; Escape lukker uden at nulstille kortet
- [x] Afprøv begge kort på computer og telefonstørrelse

# Claude: opret og ret aftaler

- [x] To aftaleværktøjer med fælles validering og medlemsadgang
- [x] Tests af oprettelse, delvise rettelser og ugyldige aftaler
- [x] Kontrol af gemte aftaler i appen og generering af Claude-værktøjslisten

# Aftalestatus Oprettet

- [x] Tilføj status i gemte aftaler, statusvalg og Claude; hold den ude af aktive aftaler
- [x] Test og kontrollér gemning og genåbning i appen

# Afregningsform

- [x] Gem Fast beløb / Efter forbrug og tilføj valget i appen og Claude
- [x] Udelad forbrugsaftaler fra faste indtægter i aftaler og relaterede visninger
- [x] Test og kontrollér oprettelse, rettelse og genåbning

# Flere bygninger pr. aftale

- [x] Bevar eksisterende tilknytninger og tilføj flervalg i aftaler og Claude
- [x] Vis samme aftale ved alle valgte bygninger uden at duplikere årsbeløb
- [x] Test tilknytning, rettelse og genåbning

# Skovparceller koblet til marker

- [x] Kobling, plantningsår og omrids på skovparceller; dublet af "Skov ved gården" fjernet; én parcel pr. skovmark
- [x] Automatisk oprettelse, kobling og frakobling når en marks type ændres
- [x] Link fra mark til skovparcel, markens navn og omrids på parcellen, aktiviteter valgt pr. parcel
- [x] Claude kan oprette og rette skovparceller og skovaktiviteter; testet og kontrolleret i appen

# Korttegnet areal på marker

- [x] Fjern korttegnet areal fra marklisten, filtrering/eksport og redigeringsvinduet
- [x] Bevar arealberegningen til skovparceller og kontrollér marklisten i appen

# Aktuelle lejeindtægter følger aftalestatus
- [x] Oprettede, ledige og afsluttede aftaler tælles ikke som aktuel bygnings- eller jagtleje
- [x] Samme statusregel på bygningskort, lejemål, jordforpagtning, matrikelkort, Overblik og Claude; historiske jagtrapporter bevarer alle aftaler
- [x] 40 tests bestået; bygningsleje 10.483 kr./2 lejemål, jagtleje 0 kr./0 aktive og aktiv aftaletotal 425.800 kr. kontrolleret i appen

# Nyt markkort

- [x] Danske luftfotos som standard, med satellit og almindeligt kort som alternativer
- [x] Kun tegnede marker vises som marker; matrikelskel er stiplede hjælpelinjer, og marker uden tegning står på en liste
- [x] Nyt tegneværktøj med fastklik på skel, fortryd, ret hjørner, løbende areal og "Start fra matrikelskel"; gemmer uden genindlæsning
- [x] Tests og kontrol af tegning, gem, fjern tegning, matrikelvisning og mobil
- [ ] Import af markgrænser fra Landbrugsstyrelsen (afventer en fil fra Casper)

# Billeder af bygninger og maskiner

- [x] Hurtigt fotoflow på mobilsiden: vælg bygning/maskine, tag foto, valgfri bemærkning, gem; "Senest brugt" som genvej
- [x] Billederne vises under bygningen (kameraknap i listen) og i maskinens vindue (fanen Billeder), med tilføj og slet
- [x] Tests og afprøvning af foto, gem, visning og sletning på telefon- og computerstørrelse

# Klassisk økonomiopsætning

- [x] Fire ens sider: Budget, Faktisk, Prognose og Likviditet med fælles faner, årsvælger, nøgletal og månedstabel
- [x] Faktisk viser kontoudtog pr. kategori mod budget; Prognose blander faktiske måneder med budget for resten
- [x] Årsresultat og Budget vs. bogført er lagt ind i de nye sider; de gamle adresser sender videre
- [x] Tests af tallene og afprøvning af alle fire sider i appen

# Kvitteringer

- [x] Scan kvittering på mobilen: billede, valgfrit beløb og butik, tydelig bekræftelse
- [x] Ny mobilforside med Scan kvittering øverst og Foto, Ny vejledning og Vidensbank som egne skærme
- [x] Kvitteringer under Økonomi med Uploadet til Dinero Ja/Nej, stort billede, rettelse og sletning
- [x] Tests og afprøvning på telefon- og computerstørrelse
- [ ] Senere: vis ved en bankpostering i Kontoudtog, når der findes en kvittering med samme beløb

# Ens kategorier i økonomien

- [x] Ét fælles kategorikatalog for Budget, Kontoudtog, Faktisk, Prognose og Claude; lån og finansiering samlet i "Finansiering og lån"
- [x] Budget grupperet pr. kategori med poster, der kan foldes ud, og kategoriskift direkte i rækken
- [x] Eksisterende budgetposter flyttet til de fælles kategorier; tests og afprøvning i appen

# BBR på bygninger

- [x] BBR-nr. på hver bygning: kolonne i listen, felt i redigeringsvinduet og "Rediger i tabel", vist på bygningsplanen, og Claude kan rette det
- [x] Dokumenter pr. bygning (papir-ikonet): upload direkte på bygningen med typen BBR-meddelelse, åbn dokumentet, og det ses under Dokumenter
- [x] Afprøvet med en testbygning og et testdokument, som er slettet igen

# BBR-oplysninger på bygninger

- [x] Byggeår, ombygningsår, tagmateriale, ydervæg og anvendelse fra BBR-meddelelsen af 14.12.2026 lagt på alle bygninger; nye kolonner Byggeår og Tag i listen
- [x] Dieseltank, Fyrrum til korntørring og Overdækning oprettet
- [x] BBR-meddelelsen ligger under Dokumenter og er knyttet til alle bygninger; ejendommens stamdata står i dokumentets note
- [x] Tørreriets areal rettet til BBR's 170 m²

# Brænde

- [x] Brænde under Produktion & Salg: stabler med billede, bygning, placering, træsort, rummeter og status (tørrer, klar, opbrugt)
- [x] Brændestabel på mobilforsiden: billede, bygning og rummeter, gem med ét tryk
- [x] Claude kan læse stablerne; tests og afprøvning på telefon- og computerstørrelse

# MCP: brændestabler

- [x] Tre værktøjer: læs billede med 10-minutters link, opret stabel og ret kun angivne felter
- [x] Tests af billeder, delvise rettelser og afviste handlinger
- [x] Generér MCP-værktøjslisten og kontrollér ændringerne

# Banksaldo og rækkefølge i kontoudtog

- [x] Gem rækkefølge og import samlet; genimport bevarer kategorier og undgår dubletter
- [x] Saldo og kontoudtog bruger rækkefølgen; usikre gamle posteringer giver ikke et gættet beløb
- [x] Genskab kendt rækkefølge fra oprindelig bankfil
- [x] Test import, genimport, saldo og visning i appen; 111 tests og browserkontrol bestået

# Direkte budgetredigering

- [x] Normal budgetoversigt med foldbare poster, direkte beløbsredigering og oprettelse
- [x] Afprøv gemning, genindlæsning, kategorier og lån; kontrollér typecheck
