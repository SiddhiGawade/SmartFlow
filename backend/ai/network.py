"""
A small neural network, written without libraries so the server stays light.

The files in ai/models are made by training/train.py.
"""

import json
import math
from pathlib import Path
from typing import List, Sequence

MODELS = Path(__file__).parent / "models"


class Network:
    """Layers of weights with tanh between them."""

    def __init__(self, layers: Sequence[dict]):
        self.layers = [(layer["weights"], layer["bias"]) for layer in layers]

    @classmethod
    def load(cls, name: str) -> "Network":
        with open(MODELS / f"{name}.json", encoding="utf-8") as file:
            return cls(json.load(file)["layers"])

    def __call__(self, values: Sequence[float]) -> List[float]:
        last = len(self.layers) - 1
        for index, (weights, bias) in enumerate(self.layers):
            values = [
                sum(w * v for w, v in zip(row, values)) + b for row, b in zip(weights, bias)
            ]
            if index < last:
                values = [math.tanh(v) for v in values]
        return values
