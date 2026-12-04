// Las pruebas no pueden depender de la suerte: los datos de ejemplo tienen que estar
// dentro del Supabase falso antes de que la app pueda leer nada (fallo suelto del 30/11).
module.exports = {
  "los datos de prueba ya están cargados en cuanto existe el Supabase falso": async (lib, assert) => {
    const {page, close} = await lib.open();
    const filas = await page.evaluate(() => window.__filasAlCargar);
    await close();
    assert.ok(filas > 0, `al cargar el Supabase falso había ${filas} filas; la app podía leer la base vacía`);
  },
};
