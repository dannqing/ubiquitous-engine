import React, { useState, useEffect, useRef } from 'react';
import { AppView, SupportedLanguage, DictionaryEntry, ChatMessage } from './types';
import * as GeminiService from './services/geminiService';
import { Chat } from "@google/genai";

// --- Icons ---
const SearchIcon = () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-6 h-6"><path strokeLinecap="round" strokeLinejoin="round" d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z" /></svg>;
const BookIcon = () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-6 h-6"><path strokeLinecap="round" strokeLinejoin="round" d="M12 6.042A8.967 8.967 0 0 0 6 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 0 1 6 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 0 1 6-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0 0 18 18a8.967 8.967 0 0 0-6 2.292m0-14.25v14.25" /></svg>;
const SpeakerIcon = () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5"><path strokeLinecap="round" strokeLinejoin="round" d="M19.114 5.636a9 9 0 0 1 0 12.728M16.463 8.288a5.25 5.25 0 0 1 0 7.424M6.75 8.25l4.72-4.72a.75.75 0 0 1 1.28.53v15.88a.75.75 0 0 1-1.28.53l-4.72-4.72H4.51c-.88 0-1.704-.507-1.938-1.354A9.01 9.01 0 0 1 2.25 12c0-.83.112-1.633.322-2.396C2.806 8.756 3.63 8.25 4.51 8.25H6.75Z" /></svg>;
const SparklesIcon = () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5"><path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904 9 18.75l-.813-2.846a4.5 4.5 0 0 0-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 0 0 3.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 0 0 3.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 0 0-3.09 3.09ZM18.259 8.715 18 9.75l-.259-1.035a3.375 3.375 0 0 0-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 0 0 2.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 0 0 2.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 0 0-2.456 2.456ZM16.894 20.567 16.5 21.75l-.394-1.183a2.25 2.25 0 0 0-1.423-1.423L13.5 18.75l1.183-.394a2.25 2.25 0 0 0 1.423-1.423l.394-1.183.394 1.183a2.25 2.25 0 0 0 1.423 1.423l1.183.394-1.183.394a2.25 2.25 0 0 0-1.423 1.423Z" /></svg>;
const ChevronLeftIcon = () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-6 h-6"><path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5 8.25 12l7.5-7.5" /></svg>;
const SaveIcon = ({ saved }: { saved: boolean }) => <svg xmlns="http://www.w3.org/2000/svg" fill={saved ? "currentColor" : "none"} viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-6 h-6"><path strokeLinecap="round" strokeLinejoin="round" d="M17.593 3.322c1.1.128 1.907 1.077 1.907 2.185V21L12 17.25 4.5 21V5.507c0-1.108.806-2.057 1.907-2.185a48.507 48.507 0 0 1 11.186 0Z" /></svg>;

export default function App() {
  const [view, setView] = useState<AppView>(AppView.ONBOARDING);
  const [nativeLang, setNativeLang] = useState<SupportedLanguage>(SupportedLanguage.ENGLISH);
  const [targetLang, setTargetLang] = useState<SupportedLanguage>(SupportedLanguage.SPANISH);
  
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [currentEntry, setCurrentEntry] = useState<DictionaryEntry | null>(null);
  const [notebook, setNotebook] = useState<DictionaryEntry[]>([]);
  
  // Chat state
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const chatSession = useRef<Chat | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Story state
  const [generatedStory, setGeneratedStory] = useState('');
  const [storyLoading, setStoryLoading] = useState(false);

  // Flashcard state
  const [currentFlashcardIndex, setCurrentFlashcardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);

  useEffect(() => {
    // Load notebook from localStorage ideally, handled in memory for now
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages]);

  const handleSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!query.trim()) return;

    setLoading(true);
    setView(AppView.SEARCH); // Ensure we are on search view
    setChatMessages([]);
    setGeneratedStory('');
    
    try {
      // 1. Get Text content
      const entry = await GeminiService.lookupTerm(query, nativeLang, targetLang);
      setCurrentEntry(entry);

      // Initialize chat session with context
      chatSession.current = GeminiService.createChatSession(
        `User is asking about "${entry.term}". Definition: ${entry.definition}. Usage: ${entry.funUsage}.`
      );

      // 2. Get Image (Parallel-ish)
      GeminiService.generateConceptImage(query).then(url => {
        if (url) {
          setCurrentEntry(prev => prev ? { ...prev, imageUrl: url } : null);
        }
      });

    } catch (error) {
      console.error(error);
      alert("Oops! Something went wrong finding that word.");
    } finally {
      setLoading(false);
    }
  };

  const toggleSave = () => {
    if (!currentEntry) return;
    const exists = notebook.find(n => n.id === currentEntry.id);
    if (exists) {
      setNotebook(notebook.filter(n => n.id !== currentEntry.id));
    } else {
      setNotebook([...notebook, currentEntry]);
    }
  };

  const handleSendMessage = async () => {
    if (!chatInput.trim() || !chatSession.current) return;
    const userMsg = chatInput;
    setChatMessages(prev => [...prev, { role: 'user', text: userMsg }]);
    setChatInput('');

    try {
      const response = await chatSession.current.sendMessage({ message: userMsg });
      setChatMessages(prev => [...prev, { role: 'model', text: response.text }]);
    } catch (error) {
      console.error(error);
    }
  };

  const handleGenerateStory = async () => {
    if (notebook.length === 0) return;
    setStoryLoading(true);
    setView(AppView.STORY);
    try {
      const story = await GeminiService.generateStory(notebook, targetLang, nativeLang);
      setGeneratedStory(story);
    } catch (err) {
      alert("Failed to weave story");
    } finally {
      setStoryLoading(false);
    }
  };

  // --- Views ---

  const renderOnboarding = () => (
    <div className="flex flex-col items-center justify-center min-h-screen bg-pop-purple p-6 text-white text-center">
      <h1 className="text-4xl font-bold mb-4">LingoPop 🍭</h1>
      <p className="mb-8 text-lg opacity-90">Your fun, witty AI language companion.</p>
      
      <div className="w-full max-w-sm space-y-4">
        <div className="text-left">
          <label className="block text-sm font-bold mb-2 ml-1">My Language</label>
          <select 
            value={nativeLang}
            onChange={(e) => setNativeLang(e.target.value as SupportedLanguage)}
            className="w-full p-4 rounded-2xl text-pop-dark font-semibold outline-none focus:ring-4 ring-pop-yellow"
          >
            {Object.values(SupportedLanguage).map(l => <option key={l} value={l}>{l}</option>)}
          </select>
        </div>

        <div className="text-left">
          <label className="block text-sm font-bold mb-2 ml-1">I want to learn</label>
          <select 
            value={targetLang}
            onChange={(e) => setTargetLang(e.target.value as SupportedLanguage)}
            className="w-full p-4 rounded-2xl text-pop-dark font-semibold outline-none focus:ring-4 ring-pop-teal"
          >
            {Object.values(SupportedLanguage).filter(l => l !== nativeLang).map(l => <option key={l} value={l}>{l}</option>)}
          </select>
        </div>

        <button 
          onClick={() => setView(AppView.SEARCH)}
          className="w-full bg-pop-yellow text-pop-dark font-bold text-xl py-4 rounded-2xl mt-8 shadow-[0_4px_0_rgb(0,0,0,0.2)] active:shadow-none active:translate-y-1 transition-all"
        >
          Let's Go! 🚀
        </button>
      </div>
    </div>
  );

  const renderSearchBar = () => (
    <form onSubmit={handleSearch} className="relative z-10 w-full max-w-md mx-auto mb-6">
      <input 
        type="text" 
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Type a word, phrase, or sentence..."
        className="w-full pl-5 pr-14 py-4 rounded-full shadow-lg border-2 border-transparent focus:border-pop-purple outline-none text-lg transition-all"
      />
      <button type="submit" className="absolute right-2 top-2 p-2 bg-pop-purple text-white rounded-full hover:bg-opacity-90 transition-colors">
        <SearchIcon />
      </button>
    </form>
  );

  const renderResult = () => {
    if (loading) return (
      <div className="flex flex-col items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-4 border-pop-purple mb-4"></div>
        <p className="text-gray-500 font-medium animate-pulse">Cooking up definitions...</p>
      </div>
    );

    if (!currentEntry) return (
      <div className="text-center text-gray-400 mt-20">
        <p className="text-xl">Search for something!</p>
      </div>
    );

    const isSaved = notebook.some(n => n.id === currentEntry.id);

    return (
      <div className="space-y-6 pb-24 animate-[fadeIn_0.5s_ease-out]">
        {/* Header Card */}
        <div className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100 relative overflow-hidden">
          <div className="flex justify-between items-start mb-2">
            <div>
              <h2 className="text-3xl font-extrabold text-pop-dark mb-1">{currentEntry.term}</h2>
              <button 
                onClick={() => GeminiService.playTextToSpeech(currentEntry.term, targetLang)}
                className="inline-flex items-center text-pop-purple font-bold text-sm bg-purple-50 px-3 py-1 rounded-full hover:bg-purple-100 transition-colors"
              >
                <SpeakerIcon /> <span className="ml-1">Listen</span>
              </button>
            </div>
            <button onClick={toggleSave} className={`p-2 rounded-full transition-colors ${isSaved ? 'text-pop-yellow bg-yellow-50' : 'text-gray-300 hover:bg-gray-50'}`}>
              <SaveIcon saved={isSaved} />
            </button>
          </div>
          
          <p className="text-lg text-gray-700 leading-relaxed font-medium">{currentEntry.definition}</p>

          {/* AI Image */}
          <div className="mt-4 w-full h-48 bg-gray-50 rounded-2xl flex items-center justify-center overflow-hidden border border-gray-100">
            {currentEntry.imageUrl ? (
               <img src={currentEntry.imageUrl} alt="Concept" className="w-full h-full object-cover animate-[fadeIn_1s]" />
            ) : (
              <span className="text-gray-300 text-sm">Painting concept...</span>
            )}
          </div>
        </div>

        {/* Fun Usage Card */}
        <div className="bg-gradient-to-br from-pop-yellow/10 to-orange-50 rounded-3xl p-6 border border-orange-100">
          <div className="flex items-center gap-2 mb-3 text-orange-600 font-bold">
            <SparklesIcon /> <span>The Vibe Check</span>
          </div>
          <p className="text-gray-800 italic leading-relaxed">"{currentEntry.funUsage}"</p>
        </div>

        {/* Examples */}
        <div className="space-y-3">
          <h3 className="font-bold text-gray-400 text-sm uppercase tracking-wider ml-2">Examples</h3>
          {currentEntry.examples.map((ex, i) => (
            <div key={i} className="bg-white p-4 rounded-2xl shadow-sm border-l-4 border-pop-teal">
               <div className="flex justify-between items-start">
                  <p className="text-lg font-semibold text-pop-dark mb-1">{ex.target}</p>
                  <button onClick={() => GeminiService.playTextToSpeech(ex.target, targetLang)} className="text-gray-400 hover:text-pop-teal">
                    <SpeakerIcon />
                  </button>
               </div>
               <p className="text-gray-500">{ex.native}</p>
            </div>
          ))}
        </div>

        {/* Chat Interface */}
        <div className="bg-white rounded-3xl shadow-sm overflow-hidden border border-gray-100">
          <div className="bg-gray-50 px-6 py-3 border-b border-gray-100 font-bold text-gray-500 text-sm">
            Have questions? Ask away!
          </div>
          <div className="p-4 h-48 overflow-y-auto space-y-3 bg-white no-scrollbar">
             {chatMessages.length === 0 && (
               <p className="text-center text-gray-300 text-sm mt-4">"Is this formal?" "Can I use it for food?"</p>
             )}
             {chatMessages.map((msg, i) => (
               <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                 <div className={`max-w-[80%] px-4 py-2 rounded-2xl text-sm ${msg.role === 'user' ? 'bg-pop-purple text-white rounded-tr-none' : 'bg-gray-100 text-gray-800 rounded-tl-none'}`}>
                   {msg.text}
                 </div>
               </div>
             ))}
             <div ref={messagesEndRef} />
          </div>
          <div className="p-3 bg-gray-50 flex gap-2">
            <input 
              className="flex-1 px-4 py-2 rounded-xl border-none focus:ring-2 ring-pop-purple outline-none text-sm"
              placeholder="Ask more..."
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
            />
            <button onClick={handleSendMessage} className="bg-pop-dark text-white p-2 rounded-xl">
              <span className="text-xs font-bold">Send</span>
            </button>
          </div>
        </div>
      </div>
    );
  };

  const renderNotebook = () => {
    if (notebook.length === 0) return (
      <div className="flex flex-col items-center justify-center h-96 text-center px-6">
        <div className="bg-gray-100 p-6 rounded-full mb-4 text-gray-400">
           <BookIcon />
        </div>
        <h3 className="text-xl font-bold text-gray-700">Your Notebook is Empty</h3>
        <p className="text-gray-500 mt-2">Save words from your searches to review them later!</p>
        <button onClick={() => setView(AppView.SEARCH)} className="mt-6 text-pop-purple font-bold">Go Search</button>
      </div>
    );

    return (
      <div className="pb-24">
        <div className="flex justify-between items-center mb-6">
           <h2 className="text-2xl font-bold text-pop-dark">My Notebook <span className="text-gray-400 text-lg">({notebook.length})</span></h2>
           <div className="flex gap-2">
             <button onClick={() => { setView(AppView.FLASHCARDS); setCurrentFlashcardIndex(0); setIsFlipped(false); }} className="bg-pop-teal text-white text-xs font-bold px-3 py-2 rounded-xl shadow-sm">
                Study
             </button>
             <button onClick={handleGenerateStory} className="bg-pop-yellow text-pop-dark text-xs font-bold px-3 py-2 rounded-xl shadow-sm">
                Story Mode
             </button>
           </div>
        </div>

        <div className="grid gap-4">
          {notebook.map((entry) => (
             <div key={entry.id} className="bg-white p-4 rounded-2xl shadow-sm flex justify-between items-center border border-gray-50">
                <div>
                   <p className="font-bold text-lg text-pop-dark">{entry.term}</p>
                   <p className="text-gray-500 text-sm truncate max-w-[200px]">{entry.definition}</p>
                </div>
                <div className="flex gap-2">
                   <button onClick={() => GeminiService.playTextToSpeech(entry.term, targetLang)} className="text-gray-300 hover:text-pop-purple p-2">
                     <SpeakerIcon />
                   </button>
                   <button onClick={() => {
                      setNotebook(notebook.filter(n => n.id !== entry.id));
                   }} className="text-gray-300 hover:text-red-400 p-2 font-bold text-lg">
                     ×
                   </button>
                </div>
             </div>
          ))}
        </div>
      </div>
    );
  };

  const renderStoryMode = () => (
    <div className="pb-24">
       <button onClick={() => setView(AppView.NOTEBOOK)} className="mb-4 text-gray-500 font-bold flex items-center gap-1 hover:text-pop-dark">
         <ChevronLeftIcon /> Back
       </button>
       <h2 className="text-2xl font-bold mb-4">✨ Notebook Story</h2>
       
       {storyLoading ? (
         <div className="p-12 text-center text-gray-500">
           <div className="animate-pulse">Weaving your words into a tale...</div>
         </div>
       ) : (
         <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100">
           <div className="prose prose-lg text-gray-700 leading-8 whitespace-pre-wrap">
              {generatedStory}
           </div>
           <div className="mt-6 flex justify-end">
             <button onClick={() => GeminiService.playTextToSpeech(generatedStory.split('\n')[0], targetLang)} className="bg-pop-purple text-white px-4 py-2 rounded-full font-bold text-sm flex items-center gap-2">
                <SpeakerIcon /> Read Story
             </button>
           </div>
         </div>
       )}
    </div>
  );

  const renderFlashcards = () => {
    const card = notebook[currentFlashcardIndex];
    if (!card) return null;

    return (
      <div className="flex flex-col items-center justify-center min-h-[80vh]">
         <div className="w-full flex justify-between mb-8 px-4">
            <button onClick={() => setView(AppView.NOTEBOOK)} className="text-gray-400 hover:text-pop-dark"><ChevronLeftIcon /></button>
            <span className="font-bold text-gray-400">{currentFlashcardIndex + 1} / {notebook.length}</span>
            <div className="w-6"></div>
         </div>

         {/* Flashcard Container */}
         <div 
           className="relative w-full max-w-sm h-96 cursor-pointer perspective-1000 group"
           onClick={() => setIsFlipped(!isFlipped)}
         >
           <div className={`relative w-full h-full duration-500 preserve-3d transition-transform ${isFlipped ? 'rotate-y-180' : ''}`}>
             
             {/* Front */}
             <div className="absolute w-full h-full backface-hidden bg-white border-2 border-pop-dark rounded-3xl shadow-[8px_8px_0_#2D3436] flex flex-col items-center justify-center p-8 text-center">
                <h3 className="text-4xl font-extrabold text-pop-dark mb-6">{card.term}</h3>
                {card.imageUrl && <img src={card.imageUrl} className="w-32 h-32 object-contain rounded-xl opacity-80" alt="hint" />}
                <p className="mt-8 text-gray-400 text-sm font-bold uppercase tracking-widest">Tap to reveal</p>
             </div>

             {/* Back */}
             <div className="absolute w-full h-full backface-hidden rotate-y-180 bg-pop-purple rounded-3xl shadow-[8px_8px_0_#000] flex flex-col items-center justify-center p-8 text-center text-white">
                <p className="text-xl font-medium mb-6">{card.definition}</p>
                <div className="bg-white/10 p-4 rounded-xl w-full">
                  <p className="text-sm italic opacity-90">"{card.examples[0]?.target}"</p>
                  <p className="text-xs opacity-70 mt-2">{card.examples[0]?.native}</p>
                </div>
                <button 
                  onClick={(e) => { e.stopPropagation(); GeminiService.playTextToSpeech(card.term, targetLang); }} 
                  className="mt-6 bg-white text-pop-purple p-3 rounded-full"
                >
                  <SpeakerIcon />
                </button>
             </div>
           </div>
         </div>

         {/* Controls */}
         <div className="flex gap-8 mt-12">
            <button 
              onClick={() => {
                if (currentFlashcardIndex > 0) {
                  setIsFlipped(false);
                  setTimeout(() => setCurrentFlashcardIndex(c => c - 1), 150);
                }
              }}
              className="bg-gray-200 p-4 rounded-full text-gray-600 disabled:opacity-30"
              disabled={currentFlashcardIndex === 0}
            >
              <ChevronLeftIcon />
            </button>
            <button 
              onClick={() => {
                if (currentFlashcardIndex < notebook.length - 1) {
                  setIsFlipped(false);
                  setTimeout(() => setCurrentFlashcardIndex(c => c + 1), 150);
                }
              }}
              className="bg-pop-yellow p-4 rounded-full text-pop-dark disabled:opacity-30"
              disabled={currentFlashcardIndex === notebook.length - 1}
            >
               <ChevronLeftIcon /> {/* Rotated via CSS if needed, but simple Left Icon is fine if we consider it prev/next */}
               <div className="transform rotate-180"><ChevronLeftIcon /></div>
            </button>
         </div>
      </div>
    );
  };

  // --- Main Layout ---

  if (view === AppView.ONBOARDING) return renderOnboarding();

  return (
    <div className="min-h-screen bg-[#F5F6FA] text-pop-dark font-sans">
       {/* Max Width Container for Mobile View */}
       <div className="max-w-xl mx-auto min-h-screen relative shadow-2xl bg-[#F5F6FA]">
          
          {/* Header */}
          {(view === AppView.SEARCH || view === AppView.NOTEBOOK) && (
            <div className="p-6 pb-2">
              <div className="flex justify-between items-center mb-6">
                <h1 className="text-2xl font-extrabold tracking-tight text-pop-purple">LingoPop</h1>
                <div className="text-xs font-bold text-gray-400 bg-white px-3 py-1 rounded-full shadow-sm">
                  {nativeLang} ➝ {targetLang}
                </div>
              </div>
              {view === AppView.SEARCH && renderSearchBar()}
            </div>
          )}

          {/* Content Area */}
          <div className="px-6 h-full overflow-y-auto">
             {view === AppView.SEARCH && renderResult()}
             {view === AppView.NOTEBOOK && renderNotebook()}
             {view === AppView.STORY && renderStoryMode()}
             {view === AppView.FLASHCARDS && renderFlashcards()}
          </div>

          {/* Bottom Nav */}
          {view !== AppView.FLASHCARDS && view !== AppView.STORY && (
            <div className="fixed bottom-0 max-w-xl w-full bg-white border-t border-gray-100 flex justify-around py-4 z-50">
               <button onClick={() => setView(AppView.SEARCH)} className={`flex flex-col items-center ${view === AppView.SEARCH ? 'text-pop-purple' : 'text-gray-300'}`}>
                  <SearchIcon />
                  <span className="text-[10px] font-bold mt-1">Search</span>
               </button>
               <button onClick={() => setView(AppView.NOTEBOOK)} className={`flex flex-col items-center ${view === AppView.NOTEBOOK ? 'text-pop-purple' : 'text-gray-300'}`}>
                  <BookIcon />
                  <span className="text-[10px] font-bold mt-1">Notebook</span>
               </button>
            </div>
          )}
       </div>
    </div>
  );
}