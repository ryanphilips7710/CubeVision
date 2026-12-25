
function ScanGrid() {
  return (
    <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
      <div data-scan-guide className="w-[65%] aspect-square grid grid-cols-3 grid-rows-3 border-2 border-blue-400">
        {Array.from({ length: 9 }).map((_, index) => (
          <div
            key={index}
            className="border border-blue-400/80"
          />
        ))}
      </div>
    </div>
  );
}

export default ScanGrid;
