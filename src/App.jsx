
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Login from "./components/Login"
import Register from "./components/Register"
import LandingPage from "./pages/LandingPage"


function App() {
  return (
    
    <>
     <BrowserRouter>
        <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />

       
      </Routes>
    </BrowserRouter>

    </>
  )
}

export default App