# Run from the project root to rebuild bundled game data from PokéAPI.
$ErrorActionPreference = 'Stop'
New-Item -ItemType Directory -Force .cache | Out-Null
foreach ($table in @('pokemon', 'pokemon_types', 'pokemon_species', 'pokemon_species_names',
                     'pokemon_dex_numbers', 'pokemon_forms', 'pokemon_form_names')) {
    curl.exe --retry 2 -fsSL "https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv/$table.csv" -o ".cache/$table.csv"
    if ($LASTEXITCODE -ne 0) { throw "Could not fetch $table" }
}
node scripts/sprites.mjs
if ($LASTEXITCODE -ne 0) { throw 'Could not prepare sprites' }
if ((Get-Item .cache/sprites.conf).Length -gt 0) {
    curl.exe --parallel --parallel-max 6 --max-time 30 --retry 2 -fsSL --config .cache/sprites.conf
    if ($LASTEXITCODE -ne 0) { throw 'Could not fetch sprites' }
}
node scripts/data.mjs
if ($LASTEXITCODE -ne 0) { throw 'Could not build catalogue' }
