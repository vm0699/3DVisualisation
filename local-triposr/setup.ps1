# Run this ONCE on the machine with the NVIDIA GPU (6GB+ VRAM is enough).
# Creates a Python venv, installs PyTorch with CUDA, clones TripoSR, and
# installs its dependencies. Takes 10-20 minutes and ~6GB of disk space.
#
# Prerequisites (install these first if you don't have them):
#   - Python 3.10 or 3.11        https://www.python.org/downloads/
#   - Git                        https://git-scm.com/downloads
#   - Current NVIDIA driver      https://www.nvidia.com/drivers
#   - CUDA Toolkit 12.1          https://developer.nvidia.com/cuda-12-1-0-download-archive
#   - VS Build Tools (C++ workload)  https://visualstudio.microsoft.com/visual-cpp-build-tools/
# The last two are only needed to build the torchmcubes extension below.

$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

if (-not (Get-Command python -ErrorAction SilentlyContinue)) {
    Write-Error "Python was not found on PATH. Install Python 3.10/3.11 and re-run."
    exit 1
}
if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
    Write-Error "Git was not found on PATH. Install Git and re-run."
    exit 1
}

if (-not (Test-Path .\venv)) {
    Write-Host "Creating virtual environment..."
    python -m venv venv
}
& .\venv\Scripts\Activate.ps1

python -m pip install --upgrade pip

Write-Host ""
Write-Host "Installing PyTorch with CUDA 12.1 support..."
pip install torch==2.3.1+cu121 torchvision==0.18.1+cu121 --index-url https://download.pytorch.org/whl/cu121

Write-Host ""
Write-Host "Installing remaining Python dependencies..."
pip install -r requirements.txt

if (-not (Test-Path .\TripoSR)) {
    Write-Host ""
    Write-Host "Cloning TripoSR..."
    git clone https://github.com/VAST-AI-Research/TripoSR.git TripoSR
}

Write-Host ""
Write-Host "Installing torchmcubes (needs a C++ compiler + matching CUDA toolkit)."
Write-Host "If this step fails, see the Troubleshooting section in README.md."
pip install "git+https://github.com/tatsy/torchmcubes.git"

Write-Host ""
Write-Host "Setup complete. Start the service with:"
Write-Host "  .\venv\Scripts\Activate.ps1"
Write-Host "  python app.py"
Write-Host ""
Write-Host "It listens on http://localhost:8008 -- leave that window running, then"
Write-Host "select the 'TripoSR (local GPU)' engine in the SAVRO 3D web app."
