
import { AppRouter } from './routes'
import { useAuth } from './context/AuthContext';
import { useEffect } from 'react';

function App() {

  const { bootstrapAuth } = useAuth();

  useEffect(() => {
    bootstrapAuth()
  }, [bootstrapAuth]);
  
  return <AppRouter />
}

export default App
