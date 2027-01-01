// Pure, testable mapping handoff. Google Maps independently calculates directions.
(function(g){
 const point=p=>p&&p.lat!=null&&p.lon!=null&&String(p.lat).trim()!==""&&String(p.lon).trim()!==""&&Number.isFinite(+p.lat)&&Number.isFinite(+p.lon)&&+p.lat>=-90&&+p.lat<=90&&+p.lon>=-180&&+p.lon<=180&&!(+p.lat===0&&+p.lon===0)?{lat:+p.lat,lon:+p.lon}:null;
 function mapUrl(origin,destination,{mode="driving",liveOrigin=false,waypoint=null}={}){
  const a=point(origin),b=point(destination),w=point(waypoint);if(!a||!b)throw Error("Confirm valid starting point and destination.");
  const u=new URL("https://www.google.com/maps/dir/");u.searchParams.set("api","1");if(!liveOrigin)u.searchParams.set("origin",a.lat+","+a.lon);u.searchParams.set("destination",b.lat+","+b.lon);
  u.searchParams.set("travelmode",["driving","walking","two-wheeler","bicycling","transit"].includes(mode)?mode:"driving");u.searchParams.set("dir_action","navigate");if(w&&!liveOrigin)u.searchParams.set("waypoints",w.lat+","+w.lon);return u.toString()
 }
 function corridorHint(r){if(!r||r.intersections?.length||!Array.isArray(r.geometry?.coordinates)||r.geometry.coordinates.length<3)return null;const xy=r.geometry.coordinates[Math.floor(r.geometry.coordinates.length/2)];return point({lon:xy[0],lat:xy[1]})}
 g.TGNavigation={mapUrl,corridorHint,point};
})(globalThis);
