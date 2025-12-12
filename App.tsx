import React, { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import { Beaker, Atom, RefreshCw, Zap, CheckCircle2, AlertCircle, Trash2, BrainCircuit, Undo2, Redo2, Timer, Trophy, Play, Scissors, Eraser, X, ScrollText, Star, ArrowRight } from 'lucide-react';
import { MOLECULE_POOL, ATOM_COLORS, BASE_SCORE_PER_LEVEL, SCORE_DECAY_PER_SEC } from './constants';
import { AtomData, BondData, AtomType, VALENCE_ELECTRONS, MoleculeLevel, SessionRecord } from './types';
import { MoleculeCanvas } from './components/MoleculeCanvas';
import { getMoleculeHint, getFunFact } from './services/geminiService';

interface GameState {
  atoms: AtomData[];
  bonds: BondData[];
}

const TOTAL_LEVELS = 5;

const App = () => {
  // Game Session State
  const [gameStarted, setGameStarted] = useState(false);
  const [gameLevels, setGameLevels] = useState<MoleculeLevel[]>([]);
  const [currentLevelIndex, setCurrentLevelIndex] = useState(0);
  const [cumulativeScore, setCumulativeScore] = useState(0);
  const [levelScore, setLevelScore] = useState(0);
  const [timeElapsed, setTimeElapsed] = useState(0);
  const [gameFinished, setGameFinished] = useState(false);
  const [sessionHistory, setSessionHistory] = useState<SessionRecord[]>([]);

  // Board State
  const [atoms, setAtoms] = useState<AtomData[]>([]);
  const [bonds, setBonds] = useState<BondData[]>([]);
  const [selectedAtomId, setSelectedAtomId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ text: string; type: 'info' | 'success' | 'error' }>({ text: "Welcome! Connect the atoms to build the molecule.", type: 'info' });
  const [loadingAI, setLoadingAI] = useState(false);
  
  // UI Modes
  const [showWinModal, setShowWinModal] = useState(false);
  const [showReviewBoard, setShowReviewBoard] = useState(false);
  const [disconnectMode, setDisconnectMode] = useState(false);
  const [funFact, setFunFact] = useState<string>("");
  const [isLevelComplete, setIsLevelComplete] = useState(false);

  // History State for Undo/Redo
  const [history, setHistory] = useState<GameState[]>([]);
  const [future, setFuture] = useState<GameState[]>([]);
  const snapshotRef = useRef<GameState | null>(null);

  const currentLevel = gameLevels[currentLevelIndex];

  // --- Helpers ---

  // Updated Star Logic based on user request
  const calculateStars = (seconds: number): number => {
    if (seconds <= 10) return 5;
    if (seconds <= 20) return 4;
    if (seconds <= 25) return 3;
    if (seconds <= 30) return 2;
    return 1;
  };

  const getTrophyTitle = (avgStars: number) => {
    if (avgStars >= 4.5) return "Fusion Genius";
    if (avgStars >= 3.5) return "Quantum Bonder";
    if (avgStars >= 2.5) return "Spark Linker";
    if (avgStars >= 1.5) return "Chain Creator";
    return "Little Connector";
  };

  // Helper to center atoms for the review board
  const getCenteredAtoms = (originalAtoms: AtomData[], containerWidth: number, containerHeight: number) => {
    if (originalAtoms.length === 0) return [];

    const xs = originalAtoms.map(a => a.x);
    const ys = originalAtoms.map(a => a.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);

    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;

    const offsetX = (containerWidth / 2) - centerX;
    const offsetY = (containerHeight / 2) - centerY;

    return originalAtoms.map(atom => ({
        ...atom,
        x: atom.x + offsetX,
        y: atom.y + offsetY
    }));
  };

  // --- Game Loop Logic ---

  const startNewGame = () => {
    const easy = MOLECULE_POOL.filter(l => l.difficulty === 1).sort(() => 0.5 - Math.random());
    const medium = MOLECULE_POOL.filter(l => l.difficulty === 2).sort(() => 0.5 - Math.random());
    const hard = MOLECULE_POOL.filter(l => l.difficulty === 3).sort(() => 0.5 - Math.random());

    const selectedLevels = [
        ...easy.slice(0, 1),
        ...medium.slice(0, 2),
        ...hard.slice(0, 2)
    ];

    while(selectedLevels.length < TOTAL_LEVELS) {
        const random = MOLECULE_POOL[Math.floor(Math.random() * MOLECULE_POOL.length)];
        if (!selectedLevels.find(l => l.id === random.id)) {
            selectedLevels.push(random);
        }
    }

    setGameLevels(selectedLevels);
    setCurrentLevelIndex(0);
    setCumulativeScore(0);
    setSessionHistory([]);
    setGameStarted(true);
    setGameFinished(false);
    initializeLevel(selectedLevels[0], true);
  };

  const initializeLevel = (level: MoleculeLevel, resetTimer: boolean = true) => {
    setBonds([]);
    setHistory([]);
    setFuture([]);
    setSelectedAtomId(null);
    setShowWinModal(false);
    setShowReviewBoard(false);
    setDisconnectMode(false);
    setIsLevelComplete(false);
    setFunFact("");
    
    if (resetTimer) {
        setTimeElapsed(0);
    }

    const newAtoms: AtomData[] = [];
    const padding = 50;
    const width = window.innerWidth > 800 ? 600 : window.innerWidth - 40;
    const height = 400;

    Object.entries(level.requiredAtoms).forEach(([typeStr, count]) => {
        const type = typeStr as AtomType;
        for (let i = 0; i < count; i++) {
            newAtoms.push({
                id: Math.random().toString(36).substr(2, 9),
                type: type,
                x: padding + Math.random() * (width - padding * 2),
                y: padding + Math.random() * (height - padding * 2),
            });
        }
    });
    setAtoms(newAtoms);
    setMessage({ 
        text: resetTimer ? `Build ${level.name}! Time is ticking.` : `Board reset. Timer is still running!`, 
        type: 'info' 
    });
  };

  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;
    // Stop timer if game finished OR modal is open (except we want pressure, but usually win modal pauses time)
    if (gameStarted && !isLevelComplete && !gameFinished && !showReviewBoard) {
        interval = setInterval(() => {
            setTimeElapsed(prev => prev + 1);
        }, 1000);
    }
    return () => clearInterval(interval);
  }, [gameStarted, isLevelComplete, gameFinished, showReviewBoard]);

  // --- History Management ---

  const saveCheckpoint = useCallback(() => {
    setHistory(prev => [...prev, { atoms, bonds }]);
    setFuture([]);
  }, [atoms, bonds]);

  const undo = () => {
    if (history.length === 0) return;
    const previous = history[history.length - 1];
    const current = { atoms, bonds };
    setFuture(prev => [current, ...prev]);
    setAtoms(previous.atoms);
    setBonds(previous.bonds);
    setHistory(prev => prev.slice(0, -1));
    setSelectedAtomId(null);
    setMessage({ text: "Undid last action.", type: 'info' });
  };

  const redo = () => {
    if (future.length === 0) return;
    const next = future[0];
    const current = { atoms, bonds };
    setHistory(prev => [...prev, current]);
    setAtoms(next.atoms);
    setBonds(next.bonds);
    setFuture(prev => prev.slice(1));
    setSelectedAtomId(null);
    setMessage({ text: "Redid last action.", type: 'info' });
  };

  // --- Actions ---

  const moveAtom = (id: string, x: number, y: number) => {
    if (isLevelComplete) return;
    setAtoms((prev) => prev.map((a) => (a.id === id ? { ...a, x, y } : a)));
  };

  const handleDragStart = () => {
    if (isLevelComplete) return;
    snapshotRef.current = { atoms, bonds };
  };

  const handleDragEnd = () => {
    if (isLevelComplete) return;
    if (!snapshotRef.current) return;
    const startState = snapshotRef.current;
    const hasMoved = atoms.some((a, i) => {
      const startAtom = startState.atoms.find(sa => sa.id === a.id);
      return startAtom && (startAtom.x !== a.x || startAtom.y !== a.y);
    });
    if (hasMoved) {
        setHistory(prev => [...prev, startState]);
        setFuture([]);
    }
    snapshotRef.current = null;
  };

  const handleAtomClick = (id: string) => {
    if (isLevelComplete) return;
    if (selectedAtomId === null) {
      setSelectedAtomId(id);
      setMessage({ 
          text: disconnectMode ? "Select another atom to break connection." : "Select another atom to connect.", 
          type: 'info' 
      });
    } else if (selectedAtomId === id) {
      setSelectedAtomId(null);
      setMessage({ text: "Deselected.", type: 'info' });
    } else {
      if (disconnectMode) {
          removeBond(selectedAtomId, id);
      } else {
          toggleBond(selectedAtomId, id);
      }
      setSelectedAtomId(null);
    }
  };

  const removeBond = (id1: string, id2: string) => {
      const existingBond = bonds.find(
        (b) => (b.sourceId === id1 && b.targetId === id2) || (b.sourceId === id2 && b.targetId === id1)
      );
      
      if (existingBond) {
          saveCheckpoint();
          setBonds((prev) => prev.filter((b) => b.id !== existingBond.id));
          setMessage({ text: "Bond disconnected.", type: 'info' });
      } else {
          setMessage({ text: "No bond exists between these atoms.", type: 'error' });
      }
  };

  const toggleBond = (id1: string, id2: string) => {
    saveCheckpoint();
    const existingBond = bonds.find(
      (b) => (b.sourceId === id1 && b.targetId === id2) || (b.sourceId === id2 && b.targetId === id1)
    );

    if (existingBond) {
      if (existingBond.order < 3) {
        setBonds((prev) =>
          prev.map((b) =>
            b.id === existingBond.id ? { ...b, order: b.order + 1 } : b
          )
        );
        setMessage({ text: `Bond upgraded to order ${existingBond.order + 1}.`, type: 'info' });
      } else {
        setBonds((prev) => prev.filter((b) => b.id !== existingBond.id));
        setMessage({ text: "Bond removed.", type: 'info' });
      }
    } else {
      const newBond: BondData = {
        id: Math.random().toString(36).substr(2, 9),
        sourceId: id1,
        targetId: id2,
        order: 1,
      };
      setBonds((prev) => [...prev, newBond]);
      setMessage({ text: "Bond created.", type: 'info' });
    }
  };

  const restartBoard = () => {
    // Restarts board but keeps timer running
    if (isLevelComplete) return;
    initializeLevel(currentLevel, false);
  };

  const clearAllBonds = () => {
      if (isLevelComplete) return;
      if (bonds.length === 0) return;
      saveCheckpoint();
      setBonds([]);
      setMessage({ text: "All bonds cleared.", type: 'info' });
  };

  // --- Validation ---

  const validateMolecule = async () => {
    if (isLevelComplete) return; // Prevent double submission

    // 1. Check Valence
    for (const atom of atoms) {
      const atomBonds = bonds.filter((b) => b.sourceId === atom.id || b.targetId === atom.id);
      const currentValence = atomBonds.reduce((sum, b) => sum + b.order, 0);
      const requiredValence = VALENCE_ELECTRONS[atom.type];

      if (currentValence !== requiredValence) {
        setMessage({
          text: `Invalid bonds for ${atom.type}. Has ${currentValence}, needs ${requiredValence}.`,
          type: 'error',
        });
        return;
      }
    }

    // 2. Check Connectivity
    if (atoms.length > 1) {
      const visited = new Set<string>();
      const stack = [atoms[0].id];
      while (stack.length > 0) {
        const current = stack.pop()!;
        if (visited.has(current)) continue;
        visited.add(current);
        
        const neighbors = bonds
          .filter(b => b.sourceId === current || b.targetId === current)
          .map(b => b.sourceId === current ? b.targetId : b.sourceId);
        
        stack.push(...neighbors);
      }
      
      if (visited.size !== atoms.length) {
        setMessage({ text: "Molecule must be fully connected.", type: 'error' });
        return;
      }
    }

    // Win State
    setIsLevelComplete(true);
    const calculatedScore = Math.max(0, BASE_SCORE_PER_LEVEL - (timeElapsed * SCORE_DECAY_PER_SEC));
    const stars = calculateStars(timeElapsed);
    setLevelScore(calculatedScore);
    
    // Save to history immediately
    setSessionHistory(prev => {
        // Double check we haven't already added this level ID (safety net)
        if (prev.some(r => r.level.id === currentLevel.id && r.level.name === currentLevel.name)) return prev;
        return [...prev, {
            level: currentLevel,
            atoms: JSON.parse(JSON.stringify(atoms)),
            bonds: JSON.parse(JSON.stringify(bonds)),
            time: timeElapsed,
            score: calculatedScore,
            stars: stars
        }];
    });
    
    setMessage({ text: "Molecule Constructed Successfully!", type: 'success' });
    setLoadingAI(true);
    const fact = await getFunFact(currentLevel.name);
    setFunFact(fact);
    setLoadingAI(false);
    setShowWinModal(true);
  };

  const handleNextLevel = () => {
    setCumulativeScore(prev => prev + levelScore);
    
    if (currentLevelIndex < TOTAL_LEVELS - 1) {
      const nextIdx = currentLevelIndex + 1;
      setCurrentLevelIndex(nextIdx);
      initializeLevel(gameLevels[nextIdx], true);
    } else {
      setGameFinished(true);
      setShowWinModal(false);
      setShowReviewBoard(false);
    }
  };

  const handleGetHint = async () => {
    setLoadingAI(true);
    const hint = await getMoleculeHint(currentLevel, atoms, bonds);
    setMessage({ text: `Dr. Bond says: ${hint}`, type: 'info' });
    setLoadingAI(false);
  };

  // --- Render Helpers ---

  const renderStars = (count: number, size: string = "w-5 h-5") => {
      return (
          <div className="flex gap-1">
              {[...Array(5)].map((_, i) => (
                  <Star 
                    key={i} 
                    className={`${size} ${i < count ? 'text-yellow-400 fill-yellow-400' : 'text-slate-600'}`} 
                  />
              ))}
          </div>
      );
  };

  // --- Main Render ---

  if (!gameStarted) {
      return (
          <div className="flex flex-col h-screen bg-slate-900 text-slate-100 font-sans items-center justify-center p-4">
              <div className="max-w-md w-full text-center space-y-8">
                  <div className="flex justify-center mb-6">
                      <div className="relative">
                        <Beaker className="w-24 h-24 text-blue-500" />
                        <Atom className="w-12 h-12 text-teal-400 absolute -top-2 -right-2 animate-spin-slow" />
                      </div>
                  </div>
                  <h1 className="text-4xl font-extrabold tracking-tight bg-gradient-to-r from-blue-400 to-teal-400 bg-clip-text text-transparent">Molecule Maker</h1>
                  <p className="text-slate-400 text-lg">
                      Solve 5 random puzzles from Easy to Hard.<br/>
                      Race against the clock to maximize your score!
                  </p>
                  
                  <button 
                    onClick={startNewGame}
                    className="w-full py-4 bg-blue-600 hover:bg-blue-500 rounded-xl font-bold text-xl shadow-lg shadow-blue-500/20 transition-all hover:-translate-y-1 flex items-center justify-center gap-2"
                  >
                      <Play className="w-6 h-6" /> Start Game
                  </button>
              </div>
          </div>
      )
  }

  if (gameFinished) {
    const totalStars = sessionHistory.reduce((acc, curr) => acc + curr.stars, 0);
    const avgStars = sessionHistory.length > 0 ? totalStars / sessionHistory.length : 0;
    const trophyTitle = getTrophyTitle(avgStars);

    return (
        <div className="flex flex-col h-screen bg-slate-900 text-slate-100 font-sans items-center justify-center p-4">
            <div className="max-w-md w-full text-center space-y-8 animate-in zoom-in fade-in duration-500">
                <div className="relative inline-block">
                    <Trophy className="w-32 h-32 text-yellow-400 mx-auto drop-shadow-[0_0_15px_rgba(250,204,21,0.5)]" />
                    <div className="absolute -bottom-4 left-1/2 -translate-x-1/2 bg-yellow-500/20 px-4 py-1 rounded-full border border-yellow-500/50 backdrop-blur-md whitespace-nowrap">
                        <span className="text-yellow-300 font-bold uppercase tracking-wider text-sm">{trophyTitle}</span>
                    </div>
                </div>
                
                <h1 className="text-4xl font-bold mt-4">Session Complete!</h1>
                
                <div className="bg-slate-800 p-8 rounded-2xl border border-slate-700 shadow-2xl space-y-4">
                    <div>
                        <p className="text-slate-400 uppercase tracking-widest text-xs font-semibold">Total Score</p>
                        <p className="text-5xl font-mono font-bold text-green-400">{cumulativeScore}</p>
                    </div>
                    <div className="w-full h-px bg-slate-700"></div>
                    <div>
                        <p className="text-slate-400 uppercase tracking-widest text-xs font-semibold mb-1">Average Performance</p>
                        <div className="flex justify-center">
                            {renderStars(Math.round(avgStars), "w-6 h-6")}
                        </div>
                    </div>
                </div>
                
                <button 
                    onClick={() => setGameStarted(false)}
                    className="px-8 py-3 bg-slate-700 hover:bg-slate-600 rounded-full font-bold transition-colors w-full"
                >
                    Back to Menu
                </button>
            </div>
        </div>
    );
  }

  return (
    <div className="flex flex-col h-screen bg-slate-900 text-slate-100 font-sans">
      
      {/* Header */}
      <header className="px-6 py-4 bg-slate-800 border-b border-slate-700 flex flex-wrap gap-4 justify-between items-center shadow-md z-10">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-blue-600 rounded-lg hidden md:block">
            <Beaker className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight hidden md:block">Molecule Maker</h1>
            <div className="flex items-center gap-2">
                <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-slate-700 text-slate-300">Level {currentLevelIndex + 1}/{TOTAL_LEVELS}</span>
                <span className={`text-xs px-2 py-0.5 rounded-full border ${currentLevel.difficulty === 1 ? 'border-green-500 text-green-400' : currentLevel.difficulty === 2 ? 'border-yellow-500 text-yellow-400' : 'border-red-500 text-red-400'}`}>
                    {currentLevel.difficulty === 1 ? 'Easy' : currentLevel.difficulty === 2 ? 'Medium' : 'Hard'}
                </span>
            </div>
          </div>
        </div>
        
        {/* Score & Timer Board */}
        <div className="flex items-center gap-6 bg-slate-900/50 px-4 py-2 rounded-full border border-slate-700">
             <div className="flex items-center gap-2">
                 <Trophy className="w-4 h-4 text-yellow-500" />
                 <span className="font-mono font-bold">{cumulativeScore}</span>
             </div>
             <div className="w-px h-4 bg-slate-700"></div>
             <div className="flex items-center gap-2">
                 <Timer className={`w-4 h-4 ${timeElapsed > 100 ? 'text-red-500 animate-pulse' : 'text-slate-400'}`} />
                 <span className="font-mono w-12">{Math.floor(timeElapsed / 60)}:{(timeElapsed % 60).toString().padStart(2, '0')}</span>
             </div>
        </div>
        
        <div className="flex items-center gap-4">
             <div className="hidden md:flex flex-col items-end mr-4">
                <span className="text-xs text-slate-400 uppercase tracking-wider font-semibold">Target</span>
                <span className="text-xl font-mono font-bold text-blue-400">{currentLevel.formula}</span>
            </div>
            
            <button 
                onClick={handleGetHint}
                disabled={loadingAI || isLevelComplete}
                className="flex items-center gap-2 px-3 py-2 bg-purple-600 hover:bg-purple-700 rounded-md text-sm font-medium transition-colors disabled:opacity-50 border border-purple-500 shadow-[0_0_10px_rgba(168,85,247,0.3)]"
            >
                {/* Cartoon Chemist Icon */}
                <div className="w-6 h-6 bg-white rounded-full flex items-center justify-center overflow-hidden border-2 border-slate-800">
                     <span className="text-xs">👨‍🔬</span>
                </div>
                {loadingAI ? "Thinking..." : "Dr. Bond"}
            </button>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex flex-1 overflow-hidden relative">
        
        {/* Sidebar / Toolbox */}
        <aside className="w-16 md:w-20 bg-slate-800/50 border-r border-slate-700 flex flex-col p-2 gap-4 z-10 backdrop-blur-sm items-center overflow-y-auto">
            <div className="space-y-2 w-full mt-4">
                <button onClick={undo} disabled={history.length === 0 || isLevelComplete} className="w-full flex flex-col items-center justify-center p-2 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-300 transition-colors disabled:opacity-30" title="Undo">
                    <Undo2 className="w-5 h-5" />
                </button>
                <button onClick={redo} disabled={future.length === 0 || isLevelComplete} className="w-full flex flex-col items-center justify-center p-2 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-300 transition-colors disabled:opacity-30" title="Redo">
                    <Redo2 className="w-5 h-5" />
                </button>
            </div>

            <div className="w-full h-px bg-slate-700 my-2"></div>

             {/* Disconnect Mode Toggle */}
             <button 
                onClick={() => {
                    if (isLevelComplete) return;
                    setDisconnectMode(!disconnectMode);
                    setSelectedAtomId(null);
                    setMessage({ 
                        text: !disconnectMode ? "Disconnect Mode: Click two bonded atoms to separate." : "Connect Mode: Click two atoms to bond.", 
                        type: 'info' 
                    });
                }} 
                disabled={isLevelComplete}
                className={`w-full flex flex-col items-center justify-center p-2 rounded-lg transition-colors ${disconnectMode ? 'bg-red-900/50 text-red-400 ring-1 ring-red-500' : 'bg-slate-700 hover:bg-slate-600 text-slate-300'} ${isLevelComplete ? 'opacity-30 cursor-not-allowed' : ''}`} 
                title={disconnectMode ? "Exit Disconnect Mode" : "Disconnect Mode"}
            >
                <Scissors className="w-5 h-5" />
                <span className="text-[9px] mt-1 font-bold">{disconnectMode ? "CUTTING" : "Cut Bond"}</span>
            </button>
            
            {/* Clear All Bonds */}
            <button onClick={clearAllBonds} disabled={bonds.length === 0 || isLevelComplete} className="w-full flex flex-col items-center justify-center p-2 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-300 transition-colors disabled:opacity-30" title="Clear All Bonds">
                <Eraser className="w-5 h-5" />
                <span className="text-[9px] mt-1 text-center leading-tight">Clear Bonds</span>
            </button>

            <div className="flex-1"></div>

            {/* Restart Board (Respawns atoms, keeps timer) */}
            <button onClick={restartBoard} disabled={isLevelComplete} className="w-full flex flex-col items-center justify-center p-2 rounded-lg bg-slate-700 hover:bg-red-900/30 text-slate-300 hover:text-red-400 transition-colors mb-4 disabled:opacity-30" title="Reset Board (Keep Time)">
                <RefreshCw className="w-5 h-5" />
                <span className="text-[9px] mt-1">Reset</span>
            </button>
        </aside>

        {/* Canvas Area */}
        <main className="flex-1 flex flex-col relative bg-slate-900">
           
           {/* Message Bar */}
           <div className={`absolute top-4 left-4 right-4 md:left-auto md:right-4 md:w-96 p-4 rounded-lg backdrop-blur-md border shadow-lg z-20 transition-all duration-300 ${
               message.type === 'error' ? 'bg-red-900/80 border-red-500/50 text-red-100' :
               message.type === 'success' ? 'bg-green-900/80 border-green-500/50 text-green-100' :
               'bg-slate-800/80 border-slate-600/50 text-slate-200'
           }`}>
               <div className="flex items-start gap-3">
                   {message.type === 'error' && <AlertCircle className="w-5 h-5 shrink-0" />}
                   {message.type === 'success' && <CheckCircle2 className="w-5 h-5 shrink-0" />}
                   {message.type === 'info' && <div className="w-5 h-5 shrink-0 bg-white rounded-full flex items-center justify-center text-xs">👨‍🔬</div>}
                   <p className="text-sm">{message.text}</p>
               </div>
           </div>

           <MoleculeCanvas
              atoms={atoms}
              bonds={bonds}
              onAtomMove={moveAtom}
              onAtomClick={handleAtomClick}
              selectedAtomId={selectedAtomId}
              onDragStart={handleDragStart}
              onDragEnd={handleDragEnd}
           />

           <div className="absolute bottom-8 left-1/2 -translate-x-1/2 z-20">
               {!isLevelComplete ? (
                    <button
                        onClick={validateMolecule}
                        className="px-8 py-3 bg-green-600 hover:bg-green-500 text-white font-bold rounded-full shadow-lg hover:shadow-green-500/20 transition-all transform hover:-translate-y-1 flex items-center gap-2"
                    >
                        <CheckCircle2 className="w-5 h-5" />
                        Validate {currentLevel.name}
                    </button>
               ) : (
                    <button
                        onClick={handleNextLevel}
                        className="px-8 py-3 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-full shadow-lg hover:shadow-blue-500/20 transition-all transform hover:-translate-y-1 flex items-center gap-2 animate-in fade-in zoom-in"
                    >
                        <ArrowRight className="w-5 h-5" />
                        {currentLevelIndex < TOTAL_LEVELS - 1 ? "Next Level" : "Finish Session"}
                    </button>
               )}
           </div>
        </main>
      </div>

      {/* Win Modal */}
      {showWinModal && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="bg-slate-800 border border-slate-600 rounded-2xl p-8 max-w-md w-full shadow-2xl transform transition-all animate-in zoom-in duration-300">
            <div className="text-center space-y-4">
              <div className="mx-auto w-16 h-16 bg-green-500/20 rounded-full flex items-center justify-center">
                 <CheckCircle2 className="w-10 h-10 text-green-400" />
              </div>
              <h2 className="text-3xl font-bold text-white">Correct Structure!</h2>
              
              <div className="flex justify-center items-center gap-2">
                  {renderStars(calculateStars(timeElapsed), "w-8 h-8")}
              </div>

              <div className="flex justify-center gap-8 py-2">
                   <div className="text-center">
                       <p className="text-xs text-slate-400 uppercase">Time</p>
                       <p className="text-xl font-mono font-bold text-white">{timeElapsed}s</p>
                   </div>
                   <div className="text-center">
                       <p className="text-xs text-slate-400 uppercase">Score</p>
                       <p className="text-xl font-mono font-bold text-green-400">+{levelScore}</p>
                   </div>
              </div>

              <div className="bg-slate-900/50 p-4 rounded-lg text-left border border-slate-700/50 relative overflow-hidden">
                  <div className="absolute top-2 right-2 opacity-10 text-4xl">👨‍🔬</div>
                  <h4 className="text-xs font-bold text-purple-400 uppercase tracking-widest mb-2 flex items-center gap-2">
                    <BrainCircuit className="w-3 h-3" /> Dr. Bond's Fact
                  </h4>
                  <p className="text-sm text-slate-300 italic">
                      {loadingAI ? "Consulting the archives..." : `"${funFact}"`}
                  </p>
              </div>

              <div className="pt-4 flex gap-3">
                 <button 
                    onClick={() => {
                        setShowWinModal(false);
                        setShowReviewBoard(true);
                    }}
                    className="flex-1 py-3 px-4 rounded-lg bg-slate-700 hover:bg-slate-600 text-white font-medium transition-colors"
                 >
                    Review Board
                 </button>
                 <button 
                    onClick={handleNextLevel}
                    className="flex-1 py-3 px-4 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-bold shadow-lg shadow-blue-500/25 transition-colors"
                 >
                    {currentLevelIndex < TOTAL_LEVELS - 1 ? 'Next Level' : 'Finish Session'}
                 </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Review Board Modal */}
      {showReviewBoard && (
         <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in duration-200">
             <div className="bg-slate-800 border border-slate-600 rounded-2xl p-6 w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl">
                 <div className="flex justify-between items-center mb-6">
                     <div className="flex items-center gap-3">
                        <ScrollText className="w-6 h-6 text-blue-400" />
                        <h2 className="text-2xl font-bold text-white">Session Review</h2>
                     </div>
                     <button onClick={() => setShowReviewBoard(false)} className="p-2 hover:bg-slate-700 rounded-full transition-colors">
                         <X className="w-6 h-6" />
                     </button>
                 </div>
                 
                 <div className="flex-1 overflow-y-auto pr-2 space-y-6">
                     {sessionHistory.length === 0 ? (
                         <div className="text-center py-12 text-slate-500">
                             No molecules completed yet. Keep playing!
                         </div>
                     ) : (
                         sessionHistory.map((record, idx) => {
                             // Assuming standard mini-canvas size of roughly 300x200 (md:w-64 is 256px, h-48 is 192px)
                             // We'll treat the internal coordinate space as 400x300 to give breathing room
                             const centeredAtoms = getCenteredAtoms(record.atoms, 400, 300);
                             
                             return (
                                 <div key={idx} className="bg-slate-900 rounded-xl p-4 border border-slate-700 flex flex-col md:flex-row gap-4">
                                     {/* Left: Stats & Info */}
                                     <div className="flex-1 space-y-3">
                                         <div className="flex justify-between items-start">
                                             <h3 className="font-bold text-xl text-blue-400">{idx + 1}. {record.level.name}</h3>
                                             {renderStars(record.stars)}
                                         </div>
                                         <p className="font-mono text-sm text-slate-400">{record.level.formula}</p>
                                         <div className="flex gap-4 text-sm font-mono text-slate-300 bg-slate-800 p-2 rounded">
                                             <span>Score: <span className="text-green-400">{record.score}</span></span>
                                             <span>Time: {record.time}s</span>
                                         </div>
                                         <div className="text-sm text-slate-400 italic border-l-2 border-slate-600 pl-3">
                                             "{record.level.description}"
                                         </div>
                                     </div>

                                     {/* Right: Molecule Snapshot */}
                                     <div className="w-full md:w-64 h-48 bg-slate-800/50 rounded-lg overflow-hidden relative border border-slate-700/50 shrink-0">
                                         <div className="absolute inset-0 pointer-events-none transform scale-75 origin-center w-[133%] h-[133%] -left-[16%] -top-[16%]">
                                            <MoleculeCanvas
                                                atoms={centeredAtoms}
                                                bonds={record.bonds}
                                                onAtomMove={() => {}}
                                                onAtomClick={() => {}}
                                                selectedAtomId={null}
                                                onDragStart={() => {}}
                                                onDragEnd={() => {}}
                                            />
                                         </div>
                                         <div className="absolute bottom-2 right-2 text-[10px] text-slate-500 uppercase font-bold tracking-wider">
                                             Correct Structure
                                         </div>
                                     </div>
                                 </div>
                             );
                         })
                     )}
                 </div>

                 <div className="mt-6 flex justify-end gap-3">
                     <button onClick={() => setShowReviewBoard(false)} className="px-6 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg font-bold transition-colors">
                         Close Review
                     </button>
                     {isLevelComplete && (
                        <button 
                            onClick={handleNextLevel}
                            className="px-6 py-2 bg-blue-600 hover:bg-blue-500 rounded-lg font-bold transition-colors flex items-center gap-2"
                        >
                            <ArrowRight className="w-4 h-4" />
                            {currentLevelIndex < TOTAL_LEVELS - 1 ? "Next Level" : "Finish Session"}
                        </button>
                     )}
                 </div>
             </div>
         </div>
      )}
    </div>
  );
};

export default App;