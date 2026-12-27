import { createRoot } from 'react-dom/client'
import '@xyflow/react/dist/style.css'
import './styles.css'
import { GraphCanvas } from './components/graph/GraphCanvas'

createRoot(document.getElementById('root')!).render(<GraphCanvas />)
