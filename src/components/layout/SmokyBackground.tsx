import React from 'react'

const SmokyBackground = () => {
  return (
    <div className="smoky-container">
      {/* Noise overlay for texture */}
      <div className="noise-overlay" />
      
      {/* Gradient vignette for focus */}
      <div className="absolute inset-0 bg-radial-vignette pointer-events-none" />
    </div>
  )
}

export default SmokyBackground

