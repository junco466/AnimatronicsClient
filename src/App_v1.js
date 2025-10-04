// client/src/App.js
import React, { useState, useEffect } from 'react';
import { io } from 'socket.io-client';
import './App.css';

const App = () => {
  // Estados
  const [socket, setSocket] = useState(null);
  const [animatronics, setAnimatronics] = useState({});
  const [connected, setConnected] = useState(false);
  const [logs, setLogs] = useState([]);

  // Conectar WebSocket al montar el componente
  useEffect(() => {
    const newSocket = io('http://localhost:5000');
    setSocket(newSocket);

    // Eventos de conexión
    newSocket.on('connect', () => {
      setConnected(true);
      addLog('🔗 Conectado al servidor');
    });

    newSocket.on('disconnect', () => {
      setConnected(false);
      addLog('🔌 Desconectado del servidor');
    });

    // Eventos de animatrónicos
    newSocket.on('animatronic_status', (data) => {
      setAnimatronics(prev => ({
        ...prev,
        [data.id]: data
      }));
      
      if (data.connected) {
        addLog(`🔌 ${data.name} conectado`);
      }
    });

    newSocket.on('animatronic_response', (data) => {
      const name = animatronics[data.id]?.name || `Animatrónico ${data.id}`;
      addLog(`📨 ${name}: ${data.action}`);
    });

    newSocket.on('command_sent', (data) => {
      const name = animatronics[data.id]?.name || `Animatrónico ${data.id}`;
      
      if (data.success) {
        addLog(`📤 ${data.action} → ${name}`);
      } else {
        addLog(`❌ Error: ${data.error}`);
      }
    });

    // Limpiar conexión al desmontar
    return () => {
      newSocket.close();
    };
  }, []);

  // Función para agregar logs
  const addLog = (message) => {
    const timestamp = new Date().toLocaleTimeString();
    const newLog = `[${timestamp}] ${message}`;
    
    setLogs(prevLogs => {
      const updatedLogs = [...prevLogs, newLog];
      // Mantener solo los últimos 20 logs
      return updatedLogs.slice(-20);
    });
  };

  // Enviar comando a animatrónico
  const sendCommand = (id, action) => {
    if (!socket) {
      addLog('❌ No hay conexión con el servidor');
      return;
    }

    if (!animatronics[id]?.connected) {
      const name = animatronics[id]?.name || `Animatrónico ${id}`;
      addLog(`❌ ${name} no está conectado`);
      return;
    }

    socket.emit('send_command', { id, action });
  };

  // Funciones auxiliares
  const getActionIcon = (action) => {
    const icons = {
      move: '🏃‍♂️',
      sound: '🔊',
      light: '💡'
    };
    return icons[action] || '🔧';
  };

  const getActionLabel = (action) => {
    const labels = {
      move: 'Mover',
      sound: 'Rugir',
      light: 'Luces'
    };
    return labels[action] || action;
  };

  const getConnectedCount = () => {
    return Object.values(animatronics).filter(a => a.connected).length;
  };

  return (
    <div className="app">
      {/* Header */}
      <div className="header">
        <h1>🎭 Control de Animatrónicos</h1>
        <div className="status-bar">
          <span className="status-item">
            {connected ? '🟢 Conectado' : '🔴 Desconectado'}
          </span>
          <span className="status-item">
            {getConnectedCount()}/3 Animatrónicos
          </span>
        </div>
      </div>

      {/* Grid de Animatrónicos */}
      <div className="animatronics-grid">
        {Object.entries(animatronics).map(([id, data]) => (
          <div
            key={id}
            className={`animatronic-card ${data.connected ? 'connected' : 'disconnected'}`}
          >
            {/* Header del animatrónico */}
            <div className="card-header">
              <h2 className="card-title">
                {data.emoji} {data.name}
              </h2>
              <div className="card-status">
                {data.connected ? '🟢 Conectado' : '🔴 Desconectado'}
              </div>
            </div>

            {/* Controles */}
            <div className="controls-grid">
              {['move', 'sound', 'light'].map(action => (
                <button
                  key={action}
                  className="control-btn"
                  onClick={() => sendCommand(id, action)}
                  disabled={!data.connected}
                >
                  <span className="btn-icon">
                    {getActionIcon(action)}
                  </span>
                  <span className="btn-label">
                    {getActionLabel(action)}
                  </span>
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Panel de Logs */}
      <div className="log-panel">
        <div className="log-header">
          📋 Registro de Actividad
        </div>
        {logs.length === 0 ? (
          <div className="log-empty">Esperando actividad...</div>
        ) : (
          logs.map((log, index) => (
            <div key={index} className="log-entry">
              {log}
            </div>
          ))
        )}
      </div>

      {/* Footer */}
      <div className="footer">
        💡 Asegúrate de que los ESP32 estén conectados al WiFi y Mosquitto esté ejecutándose
      </div>
    </div>
  );
};

export default App;