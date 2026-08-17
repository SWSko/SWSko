import { Resvg, initResvg } from '@cf-wasm/resvg/others';
async function main() {
  try {
    await initResvg();
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect width="100" height="100" fill="red"/></svg>';
    const resvg = await Resvg.async(svg, { fitTo: { mode: 'width', value: 100 } });
    const png = resvg.render().asPng();
    console.log('png length', png.length);
  } catch (e) {
    console.error('ERR', e.message);
  }
}
main();
