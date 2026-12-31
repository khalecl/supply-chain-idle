// Every product, crop, workshop and mine. Prices, timers and costs come from the original game's crops.js and minerals.js.
// One change: the bakery takes 2 flour a loaf, not 3, because at 3 a full oven lost money at usual prices.
// Protected numbers (farm 50/5/1, warehouse 100/8/2, factory 200/10/5, +5% prestige, 10 s market) are unchanged.
const R = (name, base, min, max, kind) => ({ name, base, min, max, kind })
export const RES = {
  cotton: R('Cotton', 2.5, 1, 4, 'raw'), wheat: R('Wheat', 2, .8, 3.5, 'raw'), corn: R('Corn', 1.2, .5, 2, 'raw'), sugarcane: R('Sugarcane', 2, 1, 3, 'raw'), coffee: R('Coffee beans', 4.5, 3, 6, 'raw'), strawberry: R('Strawberries', 5.5, 4, 8, 'raw'),
  cloth: R('Cloth', 5, 2, 8, 'made'), textiles: R('Textiles', 12, 5, 19, 'finished'), flour: R('Flour', 4.5, 2, 7, 'made'), bread: R('Bread', 15, 8, 22, 'finished'), animalFeed: R('Animal feed', 3, 1.5, 5, 'made'), ethanol: R('Ethanol', 8, 5, 12, 'finished'),
  sugar: R('Sugar', 5, 2.5, 8, 'made'), candy: R('Candy', 16, 10, 25, 'finished'), roastedCoffee: R('Roasted coffee', 8, 5, 12, 'made'), packagedCoffee: R('Packed coffee', 22, 15, 30, 'finished'), jam: R('Jam', 14, 12, 20, 'finished'),
  iron: R('Iron ore', 3.5, 2, 5, 'mined'), copper: R('Copper ore', 4, 3, 6, 'mined'), coal: R('Coal', 1.8, 1, 3, 'mined'), gold: R('Gold ore', 22, 15, 30, 'mined'), diamonds: R('Diamonds', 55, 40, 80, 'mined'), oil: R('Crude oil', 8, 5, 12, 'mined'), gas: R('Natural gas', 5, 3, 8, 'mined'),
  steel: R('Steel', 8, 4, 12, 'made'), wire: R('Copper wire', 7, 4, 10, 'made'), goldBars: R('Gold bars', 45, 30, 60, 'made'), tools: R('Tools', 20, 12, 28, 'finished'), electronics: R('Electronics', 18, 10, 25, 'finished'), jewelry: R('Jewelry', 70, 50, 95, 'finished'),
}
export const GOODS = Object.keys(RES)
export const CROPS = { cotton: { time: 5, op: 1 }, wheat: { time: 6, op: 1 }, corn: { time: 4, op: 1 }, sugarcane: { time: 8, op: 2 }, coffee: { time: 10, op: 3 }, strawberry: { time: 12, op: 3 } }
export const MINED = { coal: { time: 6, op: 2 }, iron: { time: 8, op: 3 }, copper: { time: 9, op: 3 }, gas: { time: 10, op: 4 }, oil: { time: 12, op: 5 }, gold: { time: 14, op: 8 }, diamonds: { time: 20, op: 12 } }
/* a workshop turns `take` of `in` into `give` of `out`. One run costs `op`, whatever the size of the load (up to BATCH) */
const W = (name, cost, op, time, i, take, out, give) => ({ name, cost, op, time, in: i, take, out, give })
export const SHOPS = {
  warehouse: W('Weaving house', 100, 2, 8, 'cotton', 1, 'cloth', .8), factory: W('Sewing factory', 200, 5, 10, 'cloth', 2, 'textiles', 1),
  mill: W('Mill', 120, 3, 7, 'wheat', 1, 'flour', .75), bakery: W('Bakery', 250, 6, 12, 'flour', 2, 'bread', 1),
  feedMill: W('Feed mill', 100, 2, 6, 'corn', 2, 'animalFeed', 1), ethanolPlant: W('Ethanol plant', 200, 4, 10, 'corn', 3, 'ethanol', 1),
  sugarMill: W('Sugar mill', 150, 3, 8, 'sugarcane', 1, 'sugar', .6), candyFactory: W('Candy factory', 300, 6, 14, 'sugar', 2, 'candy', 1),
  roaster: W('Coffee roaster', 180, 4, 9, 'coffee', 1, 'roastedCoffee', .85), packager: W('Coffee packer', 250, 5, 11, 'roastedCoffee', 2, 'packagedCoffee', 1),
  jamKitchen: W('Jam kitchen', 200, 5, 10, 'strawberry', 1, 'jam', .7),
  smelterIron: W('Iron smelter', 200, 5, 10, 'iron', 1, 'steel', .8), smelterCopper: W('Copper smelter', 200, 5, 10, 'copper', 1, 'wire', .85), smelterGold: W('Gold smelter', 250, 8, 14, 'gold', 1, 'goldBars', .7),
  toolMaker: W('Tool maker', 300, 8, 14, 'steel', 2, 'tools', 1), electronicsLab: W('Electronics lab', 300, 8, 14, 'wire', 2, 'electronics', 1), jeweler: W('Jeweler', 350, 10, 16, 'goldBars', 1, 'jewelry', 1),
}
export const BATCH = 10, FARM = { cost: 50, swap: 25 }, MINE = { cost: 150 }, SURVEY = { cost: 30, time: 5 }
/* what may lie under a plot, out of 100 */
export const UNDER = [['coal', 19], ['iron', 19], ['copper', 16], ['gas', 9], ['oil', 9], ['gold', 7], ['diamonds', 4]]

/* the town grows with everything ever sold */
export const LEVELS = [
  { at: 0, name: 'Hamlet', opens: ['cotton', 'warehouse', 'factory'] }, { at: 180, name: 'Farm village', opens: ['wheat', 'mill', 'bakery', 'land'] }, { at: 600, name: 'Corn village', opens: ['corn', 'feedMill', 'ethanolPlant'] },
  { at: 1400, name: 'Sweet village', opens: ['sugarcane', 'sugarMill', 'candyFactory'] }, { at: 2800, name: 'Mining town', opens: ['mine'] }, { at: 4800, name: 'Smelter town', opens: ['smelterIron', 'smelterCopper'] },
  { at: 7500, name: 'Coffee town', opens: ['coffee', 'roaster', 'packager'] }, { at: 11500, name: 'Workshop town', opens: ['toolMaker', 'electronicsLab'] }, { at: 17000, name: 'Berry town', opens: ['strawberry', 'jamKitchen'] },
  { at: 25000, name: 'Golden city', opens: ['smelterGold', 'jeweler'] }, { at: 40000, name: 'Grand city', opens: [] }, { at: 65000, name: 'Dream city', opens: [] },
]
export const townLevel = sold => { let l = 1; LEVELS.forEach((v, i) => { if (sold >= v.at) l = i + 1 }); return l }
export const OPENS_AT = Object.fromEntries(LEVELS.flatMap((l, i) => l.opens.map(o => [o, i + 1])))
/* nine districts of six plots. The first is free */
export const LAND = [0, 150, 300, 550, 900, 1400, 2000, 2800, 3800], PLOTS = 6

/* Everything to make the town pretty: [name, price, room in metres, town level, group] */
const D = (name, cost, r, lv, g) => ({ name, cost, r, lv, g })
export const DECOR = {
  patch: D('Flower patch', 5, 1, 1, 'Plants'), flower_pink: D('Pink flower', 2, .3, 1, 'Plants'), flower_white: D('Daisy', 2, .3, 1, 'Plants'), flower_lilac: D('Lilac flower', 2, .3, 1, 'Plants'), bush: D('Bush', 6, .8, 1, 'Plants'), hedge: D('Hedge', 8, 1, 2, 'Plants'), mushrooms: D('Mushrooms', 8, .7, 2, 'Plants'), haystack: D('Haystack', 8, .9, 2, 'Plants'), log: D('Fallen log', 6, .9, 2, 'Plants'),
  tree: D('Oak tree', 12, 1.2, 1, 'Trees'), poplar: D('Tall tree', 12, 1, 1, 'Trees'), blossom: D('Blossom tree', 15, 1.2, 2, 'Trees'), pine: D('Pine tree', 14, 1, 2, 'Trees'), palm: D('Palm tree', 20, 1, 3, 'Trees'), willow: D('Willow', 24, 1.3, 4, 'Trees'), stump: D('Tree stump', 5, .7, 2, 'Trees'),
  duck: D('Duck', 15, .6, 1, 'Animals'), cat: D('Cat', 20, .6, 2, 'Animals'), sheep: D('Sheep', 25, 1, 2, 'Animals'), bunny: D('Bunny', 22, .5, 3, 'Animals'), dog: D('Dog', 25, .6, 4, 'Animals'), cow: D('Cow', 45, 1.2, 5, 'Animals'),
  fence: D('Wood fence', 4, .9, 1, 'Street'), wall: D('Stone wall', 7, .9, 3, 'Street'), gate: D('Gate', 15, 1.1, 3, 'Street'), bench: D('Bench', 18, 1, 1, 'Street'), lamp: D('Lamp', 18, .5, 2, 'Street'), signpost: D('Signpost', 10, .5, 2, 'Street'), well: D('Well', 40, 1.1, 3, 'Street'), stall: D('Market stall', 60, 1.6, 4, 'Street'), arch: D('Heart arch', 45, 1.4, 4, 'Street'), bridge: D('Bridge', 50, 1.7, 5, 'Street'),
  basket: D('Cotton basket', 8, .6, 1, 'Things'), crate_wood: D('Wooden crate', 6, .5, 1, 'Things'), barrel: D('Barrel', 8, .5, 2, 'Things'), pallet_boxes: D('Pile of boxes', 10, .8, 2, 'Things'), wheelbarrow: D('Wheelbarrow', 20, 1, 1, 'Things'), bicycle: D('Bicycle', 22, 1, 2, 'Things'), flag: D('Flag', 12, .4, 2, 'Things'), picnic: D('Picnic', 30, 1.5, 3, 'Things'), tent: D('Tent', 40, 1.5, 4, 'Things'), campfire: D('Campfire', 25, .8, 4, 'Things'),
  pond: D('Pond', 60, 3.4, 3, 'Nature'), rock: D('Rock', 5, .7, 1, 'Nature'), rocks: D('Rock group', 10, 1.2, 2, 'Nature'), hill: D('Green hill', 40, 3, 5, 'Nature'), mountain: D('Little mountain', 90, 3.6, 7, 'Nature'), boat: D('Boat', 55, 1.4, 5, 'Nature'),
  fountain: D('Fountain', 80, 1.9, 5, 'Landmarks'), windmill: D('Windmill', 120, 1.8, 6, 'Landmarks'), tower: D('Water tower', 130, 1.6, 7, 'Landmarks'), barn: D('Red barn', 160, 4.2, 6, 'Landmarks'), balloon: D('Hot-air balloon', 200, 1.6, 8, 'Landmarks'), carousel: D('Carousel', 400, 2.8, 10, 'Landmarks'), castle: D('Castle', 900, 4, 11, 'Landmarks'), rainbow: D('Rainbow', 1500, 4, 12, 'Landmarks'),
}
