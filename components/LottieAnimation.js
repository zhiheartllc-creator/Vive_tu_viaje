"use client";

import Lottie from "lottie-react";
import travelingAnimation from "../public/animations/traveling.json";

const LottieAnimation = ({ 
  width = 300, 
  height = 300, 
  loop = true,
  className = "" 
}) => {
  return (
    <div 
      className={`flex items-center justify-center ${className}`}
      style={{ width, height }}
    >
      <Lottie 
        animationData={travelingAnimation} 
        loop={loop}
        style={{ width: "100%", height: "100%" }}
      />
    </div>
  );
};

export default LottieAnimation;
