"""Gradient accumulation lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every update of the lesson run against exact fractions. tests/test_measurements.py
holds the seeded property checks (accumulating equals the big batch, for any
packing) and the comparison with the loop that shipped. Nothing else is needed.
"""
