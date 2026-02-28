import { useEffect, useRef } from "react";

function SimulationCanvas() {

  const canvasRef = useRef(null);

  useEffect(() => {

    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");

    canvas.width = 800;
    canvas.height = 600;

    // MAP IMAGE
    const mapImg = new Image();
    mapImg.src = "/src/assets/intersection_road.png";

    // VEHICLE IMAGES
    const car = new Image();
    const bike = new Image();
    const truck = new Image();

    car.src = "/src/assets/car2.png";
    bike.src = "/src/assets/bike2.png";
    truck.src = "/src/assets/truck.png";

    const vehicleImages = [car, bike, truck];

    const vehicles = [];

    // SPAWN VEHICLES
    function spawnVehicle() {

      const directions = ["north","south","east","west"];
      const dir = directions[Math.floor(Math.random()*4)];

      const img = vehicleImages[Math.floor(Math.random()*vehicleImages.length)];

      let vehicle;

      // Larger vehicles for visibility
      const verticalWidth = 50;
      const verticalHeight = 100;

      const horizontalWidth = 100;
      const horizontalHeight = 50;

      if(dir==="south"){
        vehicle = {
          x:420,
          y:-120,
          width:verticalWidth,
          height:verticalHeight,
          speed:2,
          dir,
          img
        };
      }

      if(dir==="north"){
        vehicle = {
          x:360,
          y:720,
          width:verticalWidth,
          height:verticalHeight,
          speed:2,
          dir,
          img
        };
      }

      if(dir==="east"){
        vehicle = {
          x:-120,
          y:320,
          width:horizontalWidth,
          height:horizontalHeight,
          speed:2,
          dir,
          img
        };
      }

      if(dir==="west"){
        vehicle = {
          x:920,
          y:260,
          width:horizontalWidth,
          height:horizontalHeight,
          speed:2,
          dir,
          img
        };
      }

      vehicles.push(vehicle);
    }

    setInterval(spawnVehicle, 1500);

    // UPDATE VEHICLES
    function updateVehicles(){

      vehicles.forEach((v, index) => {

        let minDistanceAhead = Infinity;

        vehicles.forEach((other, i) => {

          if(index === i) return;

          // Only check vehicles in the same direction
          if(v.dir !== other.dir) return;

          // Check if they are in the same lane
          const isSameLane = 
            (v.dir === "south" || v.dir === "north") 
              ? Math.abs(v.x - other.x) < 40 
              : Math.abs(v.y - other.y) < 40;

          if(!isSameLane) return;

          let distanceAhead = -1;

          if(v.dir === "south" && other.y > v.y) distanceAhead = other.y - v.y;
          if(v.dir === "north" && other.y < v.y) distanceAhead = v.y - other.y;
          if(v.dir === "east" && other.x > v.x) distanceAhead = other.x - v.x;
          if(v.dir === "west" && other.x < v.x) distanceAhead = v.x - other.x;

          // Track the minimum distance to the closest vehicle ahead
          if(distanceAhead > 0 && distanceAhead < minDistanceAhead){
            minDistanceAhead = distanceAhead;
          }

        });

        // If distance is less than safe gap (~100px), stop the vehicle
        const safeGap = 120; // 100px size + 20px buffer
        const canMove = minDistanceAhead >= safeGap;

        if(!canMove) return;

        if(v.dir==="south") v.y += v.speed;
        if(v.dir==="north") v.y -= v.speed;
        if(v.dir==="east") v.x += v.speed;
        if(v.dir==="west") v.x -= v.speed;

      });

      // remove vehicles outside screen
      for(let i=vehicles.length-1;i>=0;i--){

        const v = vehicles[i];

        if(
          v.x < -200 ||
          v.x > canvas.width + 200 ||
          v.y < -200 ||
          v.y > canvas.height + 200
        ){
          vehicles.splice(i,1);
        }

      }
    }

    // DRAW VEHICLES
    function drawVehicles(){

      vehicles.forEach(v => {

        ctx.save();

        ctx.translate(v.x, v.y);

        if(v.dir==="north"){
          ctx.rotate(Math.PI);
        }

        if(v.dir==="east"){
          ctx.rotate(Math.PI/2);
        }

        if(v.dir==="west"){
          ctx.rotate(-Math.PI/2);
        }

        ctx.drawImage(
          v.img,
          -v.width/2,
          -v.height/2,
          v.width,
          v.height
        );

        ctx.restore();
      });
    }

    // ANIMATION LOOP
    function animate(){

      ctx.clearRect(0,0,canvas.width,canvas.height);

      ctx.drawImage(mapImg,0,0,canvas.width,canvas.height);

      updateVehicles();
      drawVehicles();

      requestAnimationFrame(animate);
    }

    mapImg.onload = () => {
      animate();
    };

  },[]);

  return (
    <canvas
      ref={canvasRef}
      width={800}
      height={600}
      className="rounded-lg border"
    />
  );
}

export default SimulationCanvas;