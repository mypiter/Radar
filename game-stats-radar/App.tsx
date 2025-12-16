import React from 'react';
import GameRadarChart from './components/GameRadarChart';

const App: React.FC = () => {
  return (
    <div className="min-h-screen w-full flex items-center justify-center p-2 sm:p-4 bg-gray-50">
      <div className="bg-white rounded-3xl shadow-xl p-4 sm:p-8 w-full max-w-5xl flex flex-col items-center">
        <GameRadarChart />
      </div>
    </div>
  );
};

export default App;