// client/src/App.js - VERSION COMPLETA PARA 6 ANIMALES
import React, { useState, useEffect, useRef } from 'react';
import { io } from 'socket.io-client';
import './App.css';

const App = () => {
  // Estados
  const [socket, setSocket] = useState(null);
  const [animatronics, setAnimatronics] = useState({});
  const [connected, setConnected] = useState(false);
  const [logs, setLogs] = useState([]);
  const [currentView, setCurrentView] = useState('selector');
  const [selectedAnimal, setSelectedAnimal] = useState(null);
  
  // Ref para evitar logs duplicados
  const animatronicsRef = useRef({});
  const lastLogRef = useRef('');

  // Actualizar ref cuando cambie el estado
  useEffect(() => {
    animatronicsRef.current = animatronics;
  }, [animatronics]);

  // Detectar animal desde URL
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const animalId = urlParams.get('animal');
    
    if (animalId && ['1', '2', '3', '4', '5', '6'].includes(animalId)) {
      setCurrentView('individual');
      setSelectedAnimal(animalId);
    } else {
      setCurrentView('selector');
    }
  }, []);

  // Conectar WebSocket al montar el componente
  useEffect(() => {
    // Detectar backend URL
    let serverUrl;
    
    // 1. Primero: Variable de entorno (Railway/Render)
    if (process.env.REACT_APP_BACKEND_URL) {
      serverUrl = process.env.REACT_APP_BACKEND_URL;
      console.log('🔗 Usando REACT_APP_BACKEND_URL:', serverUrl);
    }
    // 2. Segundo: Desarrollo local
    else if (window.location.hostname === 'localhost') {
      serverUrl = 'http://localhost:5000';
      console.log('🔗 Desarrollo local:', serverUrl);
    }
    // 3. Tercero: Inferir de la URL actual (funciona en Railway/Render/cualquier hosting)
    else {
      // Si el frontend está en "animatronics-frontend.up.railway.app"
      // El backend estará en "animatronics-backend.up.railway.app"
      const currentHost = window.location.hostname;
      const backendHost = currentHost.replace('frontend', 'backend');
      serverUrl = `https://${backendHost}`;
      console.log('🔗 Inferido automáticamente:', serverUrl);
    }
    
    console.log('🚀 Conectando WebSocket a:', serverUrl);
    
    // Configuración de Socket.IO con CORS y opciones de reconexión
    const newSocket = io(serverUrl, {
      // Opciones de transporte
      transports: ['websocket', 'polling'],
      
      // CORS y credenciales
      withCredentials: true,
      
      // Opciones de reconexión
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      
      // Timeout
      timeout: 20000,
      
      // Headers adicionales para CORS
      extraHeaders: {
        'Access-Control-Allow-Origin': window.location.origin
      },
      
      // Query params para debugging
      query: {
        client: 'react-app',
        version: '1.0'
      }
    });
    
    // Event listeners para debugging de conexión
    newSocket.on('connect_error', (error) => {
      console.error('❌ Error de conexión:', error.message);
      console.error('   Intentando conectar a:', serverUrl);
      addSimpleLog(`❌ Error conectando al servidor: ${error.message}`);
    });
    
    newSocket.on('connect_timeout', () => {
      console.error('⏱️ Timeout de conexión');
      addSimpleLog('⏱️ Timeout conectando al servidor');
    });
    
    newSocket.on('reconnect_attempt', (attempt) => {
      console.log(`🔄 Intento de reconexión ${attempt}...`);
    });
    
    newSocket.on('reconnect_failed', () => {
      console.error('❌ Falló la reconexión después de múltiples intentos');
      addSimpleLog('❌ No se pudo reconectar al servidor');
    });
    
    setSocket(newSocket);

    // Eventos de conexión
    newSocket.on('connect', () => {
      setConnected(true);
      addSimpleLog('🔗 Conectado al servidor');
    });

    newSocket.on('disconnect', () => {
      setConnected(false);
      addSimpleLog('🔌 Desconectado del servidor');
    });

    // Eventos de animatrónicos
    newSocket.on('animatronic_status', (data) => {
      setAnimatronics(prev => ({
        ...prev,
        [data.id]: data
      }));
      
      if (data.connected) {
        addSimpleLog(`🔌 ${data.name} conectado`);
      }
    });

    newSocket.on('animatronic_response', (data) => {
      const animalName = animatronicsRef.current[data.id]?.name || `Animatrónico ${data.id}`;
      addSimpleLog(`📨 ${animalName}: ${data.action}`);
    });

    newSocket.on('command_sent', (data) => {
      const animalName = animatronicsRef.current[data.id]?.name || `Animatrónico ${data.id}`;
      
      if (data.success) {
        addSimpleLog(`📤 ${data.action} → ${animalName}`);
      } else {
        addSimpleLog(`❌ Error: ${data.error}`);
      }
    });

    return () => {
      newSocket.close();
    };
  }, []);

  // Función para agregar logs sin duplicados
  const addSimpleLog = (message) => {
    const timestamp = new Date().toLocaleTimeString();
    const newLog = `[${timestamp}] ${message}`;
    
    // Evitar duplicados comparando con el último log
    if (lastLogRef.current === newLog) {
      return; // No agregar si es idéntico al anterior
    }
    
    lastLogRef.current = newLog;
    
    setLogs(prevLogs => {
      const updatedLogs = [...prevLogs, newLog];
      return updatedLogs.slice(-50); // Mantener últimos 50 logs
    });
  };

  // Enviar comando a animatrónico
  const sendCommand = (id, action) => {
    if (!socket) {
      addSimpleLog('❌ No hay conexión con el servidor');
      return;
    }

    if (!animatronics[id]?.connected) {
      const name = animatronics[id]?.name || `Animatrónico ${id}`;
      addSimpleLog(`❌ ${name} no está conectado`);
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
      sound: 'Sonido',
      light: 'Luces'
    };
    return labels[action] || action;
  };

  const getConnectedCount = () => {
    return Object.values(animatronics).filter(a => a.connected).length;
  };

  const getSoundDescription = (animalId) => {
    const descriptions = {
      '1': 'Reproducir croar característico',      // Sapo Dardo
      '2': 'Reproducir rugido de jaguar',         // Jaguar
      '3': 'Reproducir chillido de armadillo',    // Armadillo
      '4': 'Reproducir clic de delfín',           // Delfín Rosado
      '5': 'Reproducir chillido de nutria',       // Nutria
      '6': 'Reproducir grito de guacamaya'        // Guacamaya Jacinto
    };
    return descriptions[animalId] || 'Reproducir sonido característico';
  };

  // Componente Selector de Animales
  const AnimalSelector = () => (
    <div className="app">
      <div className="header">
        <h1>🎭 Selecciona tu Animatrónico</h1>
        <div className="status-bar">
          <span className="status-item">
            {connected ? '🟢 Conectado' : '🔴 Desconectado'}
          </span>
          <span className="status-item">
            {getConnectedCount()}/6 Animatrónicos
          </span>
        </div>
      </div>

      <div className="selector-grid">
        {Object.entries(animatronics).map(([id, data]) => (
          <div key={id} className={`selector-card ${data.connected ? 'connected' : 'disconnected'}`}>
            <div className="selector-animal">
              <div className="animal-icon">{data.emoji}</div>
              <h2>{data.name}</h2>
              <div className="connection-indicator">
                {data.connected ? '🟢 Conectado' : '🔴 Desconectado'}
              </div>
            </div>
            
            <div className="selector-actions">
              <a 
                href={`?animal=${id}`} 
                className="control-link"
                onClick={(e) => {
                  e.preventDefault();
                  setCurrentView('individual');
                  setSelectedAnimal(id);
                  window.history.pushState({}, '', `?animal=${id}`);
                }}
              >
                🎮 Controlar {data.name}
              </a>
              
              <div className="url-info">
                📱 URL: <code>localhost:3000?animal={id}</code>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="broadcast-section">
        <h3>🎛️ Control General</h3>
        <p>También puedes usar la vista general con todos los animales</p>
        <button 
          className="broadcast-btn"
          onClick={() => setCurrentView('broadcast')}
        >
          📊 Vista Broadcast
        </button>
      </div>
    </div>
  );

  // Componente Control Individual
  const IndividualControl = ({ animalId }) => {
    const animal = animatronics[animalId];
    
    if (!animal) {
      return (
        <div className="app">
          <div className="loading">
            <h2>⏳ Conectando con animatrónico {animalId}...</h2>
            <p>Esperando información del dispositivo</p>
          </div>
        </div>
      );
    }

    return (
      <div className="app individual-view">
        {/* Header Individual */}
        <div className="header">
          <button 
            className="back-btn"
            onClick={() => {
              setCurrentView('selector');
              window.history.pushState({}, '', '/');
            }}
          >
            ← Volver
          </button>
          
          <div className="animal-header">
            <span className="animal-icon-large">{animal.emoji}</span>
            <h1>Control de {animal.name}</h1>
            <div className={`status-indicator ${animal.connected ? 'connected' : 'disconnected'}`}>
              {animal.connected ? '🟢 Conectado' : '🔴 Desconectado'}
            </div>
          </div>
        </div>

        {/* Controles Grandes */}
        <div className="individual-controls">
          {['move', 'sound', 'light'].map(action => (
            <button
              key={action}
              className={`individual-btn ${action}`}
              onClick={() => sendCommand(animalId, action)}
              disabled={!animal.connected}
            >
              <div className="btn-content">
                <span className="btn-icon-large">
                  {getActionIcon(action)}
                </span>
                <div className="btn-text">
                  <span className="btn-label-large">
                    {getActionLabel(action)}
                  </span>
                  <span className="btn-description">
                    {action === 'move' && 'Activar movimiento del animatrónico'}
                    {action === 'sound' && getSoundDescription(animalId)}
                    {action === 'light' && 'Encender/apagar sistema de luces'}
                  </span>
                </div>
              </div>
            </button>
          ))}
        </div>

        {/* Log Individual */}
        <div className="log-panel">
          <div className="log-header">
            📋 Actividad de {animal.name}
          </div>
          {logs.filter(log => log.includes(animal.name) || log.includes(`Animatrónico ${animalId}`)).length === 0 ? (
            <div className="log-empty">No hay actividad reciente de {animal.name}...</div>
          ) : (
            logs
              .filter(log => log.includes(animal.name) || log.includes(`Animatrónico ${animalId}`))
              .slice(-15)
              .map((log, index) => (
                <div key={index} className="log-entry">
                  {log}
                </div>
              ))
          )}
        </div>
      </div>
    );
  };

  // Componente Vista Broadcast (todos los animales)
  const BroadcastView = () => (
    <div className="app broadcast-view">
      <div className="header">
        <button 
          className="back-btn"
          onClick={() => setCurrentView('selector')}
        >
          ← Volver
        </button>
        <h1>🎭 Control General - Todos los Animatrónicos</h1>
        <div className="status-bar">
          <span className="status-item">
            {connected ? '🟢 Conectado' : '🔴 Desconectado'}
          </span>
          <span className="status-item">
            {getConnectedCount()}/6 Animatrónicos
          </span>
        </div>
      </div>

      <div className="animatronics-grid">
        {Object.entries(animatronics).map(([id, data]) => (
          <div
            key={id}
            className={`animatronic-card ${data.connected ? 'connected' : 'disconnected'}`}
          >
            <div className="card-header">
              <h2 className="card-title">
                {data.emoji} {data.name}
              </h2>
              <div className="card-status">
                {data.connected ? '🟢 Conectado' : '🔴 Desconectado'}
              </div>
            </div>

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

      <div className="log-panel">
        <div className="log-header">
          📋 Registro General de Actividad
        </div>
        {logs.length === 0 ? (
          <div className="log-empty">Esperando actividad...</div>
        ) : (
          logs.slice(-20).map((log, index) => (
            <div key={index} className="log-entry">
              {log}
            </div>
          ))
        )}
      </div>
    </div>
  );

  // Renderizar vista según el estado
  if (currentView === 'individual' && selectedAnimal) {
    return <IndividualControl animalId={selectedAnimal} />;
  } else if (currentView === 'broadcast') {
    return <BroadcastView />;
  } else {
    return <AnimalSelector />;
  }
};

export default App;