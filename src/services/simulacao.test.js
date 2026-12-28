import { simulate } from "./simulacao";

// Os mesmos instantes conferidos em PositionServiceTests, na API.
test.each([
  [0, -3.871737, -38.612374, "METRO"],
  [60, -3.869545, -38.61568, "METRO"],
  [130, -3.867573, -38.619985, "METRO"],
  [135, -3.867573, -38.619985, "CAMPUS"],
  [260, -3.871737, -38.612374, "CAMPUS"],
  [270, -3.871737, -38.612374, "METRO"],
])("aos %i segundos", (second, lat, lng, destination) => {
  const position = simulate(second * 1000);
  expect(position.lat).toBeCloseTo(lat, 9);
  expect(position.lng).toBeCloseTo(lng, 9);
  expect(position.destination).toBe(destination);
  expect(position.simulated).toBe(true);
});
