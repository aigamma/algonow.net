import sys
from explore117f import *
if __name__ == "__main__":
    for d, rate, steps, every, far in ((6, 0.15, 240, 20, 3), (6, 0.2, 240, 20, 3), (6, 0.15, 320, 20, 3), (6, 0.2, 320, 20, 3), (6, 0.2, 320, 20, 4), (6, 0.15, 240, 20, 2)):
        study(d, rate, steps, every, far)
