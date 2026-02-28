import SimulationCanvas from "./components/SimulationCanvas";

function App() {

  return (

    <div className="bg-black min-h-screen p-6 text-white">

      <h1 className="text-3xl mb-6">
        Smart Traffic Simulation 🚦
      </h1>

      <SimulationCanvas/>

    </div>

  );

}

export default App;