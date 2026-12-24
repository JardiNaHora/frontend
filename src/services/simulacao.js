// Mesma simulação do PositionService da API: 2 minutos de viagem e 15 segundos parada em cada ponta.
const TRIP = 120;
const STOP = 15;
const ROUTE = [
  [-3.871737, -38.612374],
  [-3.869545, -38.61568],
  [-3.867573, -38.619985],
];

export function simulate(milliseconds) {
  const leg = TRIP + STOP;
  const moment = (milliseconds / 1000) % (2 * leg);
  const toMetro = moment < leg;
  const progress = Math.min(1, (moment % leg) / TRIP);
  const along = (toMetro ? progress : 1 - progress) * (ROUTE.length - 1);
  const from = Math.min(Math.floor(along), ROUTE.length - 2);
  const point = (axis) =>
    ROUTE[from][axis] + (ROUTE[from + 1][axis] - ROUTE[from][axis]) * (along - from);
  return {
    lat: point(0),
    lng: point(1),
    destination: toMetro ? "METRO" : "CAMPUS",
    simulated: true,
  };
}
