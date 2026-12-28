from explore117h import *
if __name__ == "__main__":
    for d, rate, far in ((2, 0.3, 3), (2, 0.3, 5), (2, 0.4, 5), (2, 0.5, 6), (2, 0.2, 4), (3, 0.3, 3), (3, 0.3, 4), (4, 0.25, 3), (4, 0.3, 4)):
        study(d, rate, far=far)
