const images = import.meta.glob("./assets/*.svg", {
  eager: true,
  import: "default",
  query: "?url",
});
export function art(name: string, width?: number) {
  return (
    <img
      alt=""
      draggable={false}
      width={width}
      src={images["./assets/" + name + ".svg"] as string}
    />
  );
}
export const brand = (
  <div className="fw-brand">
    <b>FW</b>FleetWala
  </div>
);
export const cities = ["Bhopal", "Indore", "Gwalior"];
